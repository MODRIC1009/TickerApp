import { AIError } from "../errors";
import { parseResearchResult } from "../research-parser";
import { auditResearchEvidence } from "../evidence-audit";
import { researchSchema } from "../research-schema";
import type {
  AIProviderHealth,
  AIResearchProvider,
  AIResearchRequest,
  ResearchResult,
} from "../types";

export interface OpenAICompatibleProviderConfig {
  id: string;
  name: string;
  model: string;
  baseUrl: string;
  apiKey: string;
  timeoutMs?: number;
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
    finish_reason?: string | null;
  }>;
}

export class OpenAICompatibleProvider implements AIResearchProvider {
  readonly capabilities = { research: true } as const;

  constructor(
    private readonly config: OpenAICompatibleProviderConfig,
  ) {}

  get id(): string {
    return this.config.id;
  }

  get name(): string {
    return this.config.name;
  }

  get model(): string {
    return this.config.model;
  }

  async research(request: AIResearchRequest): Promise<ResearchResult> {
    if (!this.config.apiKey.trim()) {
      throw new AIError(
        "provider_unavailable",
        `AI provider "${this.id}" is not configured with an API key.`,
        { providerId: this.id },
      );
    }

    try {
      return await this.requestAndParse(
        request,
        request.prompt,
        1,
      );
    } catch (error) {
      if (!this.isRepairableOutputError(error)) {
        throw error;
      }

      const repairPrompt = [
        request.prompt,
        "",
        "Your previous response failed the required JSON schema.",
        "Return one complete corrected JSON object.",
        "Return valid JSON only. No Markdown.",
        "Required fields: thesis, bullCase, bearCase, catalysts, risks, sections, evidence, confidence, limitations.",
        "thesis must be a non-empty string.",
        "bullCase, bearCase, catalysts, risks, limitations must each contain at least one non-empty string.",
        "sections must contain at least one object with non-empty title, summary, and keyPoints.",
        "evidence must be an array. Use [] when no source was supplied.",
        'confidence must be "high", "medium", or "low".',
      ].join("\n");

      return this.requestAndParse(
        request,
        repairPrompt,
        2,
      );
    }
  }

  private isRepairableOutputError(error: unknown): boolean {
    if (!(error instanceof AIError) || error.code !== "provider_error") {
      return false;
    }

    const message = error.message.toLowerCase();

    return (
      message.includes("research output") ||
      message.includes("research section") ||
      message.includes("research evidence") ||
      message.includes("confidence") ||
      message.includes("invalid json")
    );
  }

  private async requestAndParse(
    request: AIResearchRequest,
    prompt: string,
    attempt: number,
  ): Promise<ResearchResult> {
    const timeoutMs = this.config.timeoutMs ?? 90_000;
    const startedAt = Date.now();

    const controller = new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, timeoutMs);

    const isOllama = this.id === "ollama";

    const requestBody = {
      model: this.model,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],

      ...(isOllama
        ? {
            stream: false,

            // Ollama supports structured JSON output.
            response_format: {
              type: "json_object" as const,
            },

            // The complete research schema needs more than 320 tokens.
            // Truncating it forces a second generation and still loses data.
            max_tokens: 1200,

            temperature: 0,
          }
        : {}),
      ...(this.id === "groq" ? {
        stream: false,
        response_format: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"].includes(this.model)
          ? { type: "json_schema" as const, json_schema: { name: "equity_research", strict: true, schema: researchSchema } }
          : { type: "json_object" as const },
        // Leave room for filing context within Groq's free-tier token limits.
        max_completion_tokens: 3072,
        reasoning_effort: "medium",
        include_reasoning: false,
        temperature: 0,
      } : {}),
    };

    let response: Response;

    try {
      response = await fetch(
        `${this.config.baseUrl.replace(/\/$/, "")}/chat/completions`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${this.config.apiKey}`,
          },
          body: JSON.stringify(requestBody),
          signal: controller.signal,
        },
      );

      if (response.status === 429) {
        this.logAttempt(
          attempt,
          startedAt,
          "rate_limited",
        );

        throw new AIError(
          "rate_limited",
          `AI provider "${this.id}" is rate limited.`,
          { providerId: this.id },
        );
      }

      if (response.status === 413) {
        throw new AIError("invalid_request", "The research request is too large for the AI service. Shorten the question or document and try again.", { providerId: this.id });
      }

      if (!response.ok) {
        if (this.id === "groq" && response.status === 400) {
          // Read only the machine code. Never expose failed_generation or raw
          // provider messages, which may contain private output or user data.
          let code: unknown;
          try { code = (await response.json())?.error?.code; } catch {
            if (controller.signal.aborted) throw new AIError("provider_unavailable", "AI provider timed out while reading an error response.", { providerId: this.id });
          }
          if (code === "json_validate_failed") {
            throw new AIError("provider_error", "AI research output contains invalid JSON.", { providerId: this.id });
          }
        }
        this.logAttempt(
          attempt,
          startedAt,
          `http_${response.status}`,
        );

        throw new AIError(
          "provider_error",
          `AI provider "${this.id}" returned HTTP ${response.status}.`,
          {
            providerId: this.id,
            details: {
              status: response.status,
            },
          },
        );
      }

      /*
       * IMPORTANT:
       * Keep the timeout active while reading the response body.
       *
       * Previously clearTimeout() lived in a finally block immediately
       * after fetch(). That meant response.json() was no longer covered
       * by the timeout. The provider test intentionally verifies that
       * body consumption remains protected by the same timeout.
       */
      let payload: ChatCompletionResponse;

      try {
        payload =
          (await response.json()) as ChatCompletionResponse;
      } catch (error) {
        const timedOut =
          controller.signal.aborted ||
          error instanceof Error &&
          error.name === "AbortError";

        this.logAttempt(
          attempt,
          startedAt,
          timedOut
            ? "response_body_timeout"
            : "invalid_api_response",
        );

        throw new AIError(
          timedOut
            ? "provider_unavailable"
            : "provider_error",
          timedOut
            ? `AI provider "${this.id}" timed out after ${timeoutMs} ms while reading the response.`
            : `AI provider "${this.id}" returned an invalid API response.`,
          {
            providerId: this.id,
            cause: error,
          },
        );
      }

      const content =
        payload.choices?.[0]?.message?.content?.trim();

      if (!content) {
        this.logAttempt(
          attempt,
          startedAt,
          "empty_response",
        );

        throw new AIError(
          "provider_error",
          `AI provider "${this.id}" returned an empty response.`,
          { providerId: this.id },
        );
      }

      let parsed: unknown;

      try {
        parsed = JSON.parse(content);
      } catch (error) {
        this.logAttempt(
          attempt,
          startedAt,
          "invalid_json",
        );

        throw new AIError(
          "provider_error",
          `AI provider "${this.id}" returned invalid JSON.`,
          {
            providerId: this.id,
            cause: error,
          },
        );
      }

      try {
        const result = parseResearchResult(
          parsed,
          request.input,
          this.id,
          this.model,
        );

        this.logAttempt(
          attempt,
          startedAt,
          payload.choices?.[0]?.finish_reason === "length"
            ? "valid_json_generation_limit_reached"
            : "success",
        );

        return auditResearchEvidence(result, request.input);
      } catch (error) {
        this.logAttempt(
          attempt,
          startedAt,
          "schema_validation_failed",
        );

        throw error;
      }
    } catch (error) {
      if (
        error instanceof AIError
      ) {
        throw error;
      }

      const timedOut =
        controller.signal.aborted ||
        error instanceof Error &&
        error.name === "AbortError";

      this.logAttempt(
        attempt,
        startedAt,
        timedOut
          ? "request_timeout"
          : "request_failed",
      );

      throw new AIError(
        "provider_unavailable",
        timedOut
          ? `AI provider "${this.id}" timed out after ${timeoutMs} ms.`
          : `AI provider "${this.id}" could not be reached.`,
        {
          providerId: this.id,
          cause: error,
        },
      );
    } finally {
      // The timeout remains active through fetch + response.json().
      clearTimeout(timeout);
    }
  }

  private logAttempt(
    attempt: number,
    startedAt: number,
    outcome: string,
  ): void {
    if (this.id !== "ollama") {
      return;
    }

    console.info(
      `[ai-research-timing] provider=${this.id} model=${this.model} attempt=${attempt} durationMs=${Date.now() - startedAt} outcome=${outcome}`,
    );
  }

  async healthCheck(): Promise<AIProviderHealth> {
    if (!this.config.apiKey.trim()) {
      return {
        status: "unavailable",
        checkedAt: new Date().toISOString(),
        message:
          "Provider API key is not configured.",
      };
    }

    return {
      status: "healthy",
      checkedAt: new Date().toISOString(),
      message:
        "Provider configuration is present.",
    };
  }
}
