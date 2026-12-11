// Groq GPT-OSS supports strict JSON Schema output. Application validation and
// citation auditing still run: a valid shape does not establish factual truth.
const text = { type: "string", minLength: 1 } as const;
const texts = { type: "array", minItems: 1, items: text } as const;
const confidence = { type: "string", enum: ["high", "medium", "low"] } as const;

export const researchSchema = {
  type: "object",
  additionalProperties: false,
  required: ["thesis", "bullCase", "bearCase", "catalysts", "risks", "sections", "evidence", "confidence", "limitations"],
  properties: {
    thesis: { ...text, description: "Answer the actual question directly. If a combined total is requested, give the combined value before its components." },
    bullCase: texts,
    bearCase: texts,
    catalysts: texts,
    risks: texts,
    sections: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "summary", "keyPoints"],
        properties: { title: text, summary: text, keyPoints: texts },
      },
    },
    evidence: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["source", "claim", "relevance"],
        properties: { source: text, claim: text, relevance: confidence },
      },
    },
    confidence,
    limitations: texts,
  },
} as const;
