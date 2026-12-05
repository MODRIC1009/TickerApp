import { expect, it } from "vitest";
import { BodyLimitError, readBoundedJson } from "./bounded-json";
it("reads valid JSON without requiring Content-Length", async () => {
  expect(await readBoundedJson(new Request("http://localhost", { method: "POST", body: '{"ok":true}' }), 100)).toEqual({ ok: true });
});
it("rejects actual oversized bodies even when the declared length is false", async () => {
  const request = new Request("http://localhost", { method: "POST", body: JSON.stringify("x".repeat(100)), headers: { "content-length": "1" } });
  await expect(readBoundedJson(request, 10)).rejects.toBeInstanceOf(BodyLimitError);
});
it("counts UTF-8 bytes, not JavaScript characters", async () => {
  await expect(readBoundedJson(new Request("http://localhost", { method: "POST", body: '"€€"' }), 6)).rejects.toBeInstanceOf(BodyLimitError);
});
