import { afterEach, expect, it, vi } from "vitest";
import { filing, narrative, rankPassages } from "./filing-passages";
vi.mock("./request-budget", () => ({ consumeRequestBudget: async () => true }));
afterEach(() => {
  vi.restoreAllMocks();
});

it("keeps executable, hidden and tabular content out of evidence", () => {
  const text = narrative(
    "<head><title>Hidden</title></head><script>Hidden</script><ix:hidden>Hidden</ix:hidden><table><tr><td>Hidden</td></tr></table><p>Primary supplier &amp; supply chain</p>",
  );
  expect(text).toEqual(["Primary supplier & supply chain"]);
  expect(rankPassages(text, "supply chain risks")[0].text).toBe(text[0]);
  expect(rankPassages(text, "revenue forecast")).toEqual([]);
  expect(rankPassages(text, "what are the risks")).toEqual([]);
});

it("links to the verified issuer archive and reuses public filings", async () => {
  const send = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      Response.json({
        cik: "0000000001",
        filings: {
          recent: {
            form: ["10-Q"],
            accessionNumber: ["0000000001-26-000123"],
            filingDate: ["2026-10-30"],
            primaryDocument: ["main.htm"],
          },
        },
      }),
    )
    .mockResolvedValueOnce(new Response("<p>Quarterly report</p>"));
  const doc = await filing("0000000001", "10-Q", "test");
  expect(doc?.url).toBe(
    "https://www.sec.gov/Archives/edgar/data/1/000000000126000123/main.htm",
  );
  expect(await filing("0000000001", "10-Q", "test")).toEqual(doc);
  expect(send).toHaveBeenCalledTimes(2);
});

it("rejects inconsistent issuer metadata before requesting HTML", async () => {
  const send = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ cik: 2 }));
  await expect(filing("0000000003", "10-K", "test")).rejects.toThrow(
    "Issuer mismatch",
  );
  expect(send).toHaveBeenCalledTimes(1);
});
