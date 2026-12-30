import { parse, type DefaultTreeAdapterMap } from "parse5";
import { consumeRequestBudget } from "./request-budget";

type Document = { url: string; filed: string; form: string; chunks: string[] };
const cache = new Map<string, { expires: number; document: Document }>();

export function narrative(html: string) {
  const stack: DefaultTreeAdapterMap["node"][] = [parse(html)];
  const text: string[] = [];
  while (stack.length) {
    const node = stack.pop()!;
    if (
      "tagName" in node &&
      [
        "table",
        "style",
        "script",
        "head",
        "ix:header",
        "ix:hidden",
        "noscript",
      ].includes(node.tagName)
    )
      continue;
    if ("value" in node && node.nodeName === "#text") text.push(node.value);
    if ("childNodes" in node)
      for (let i = node.childNodes.length - 1; i >= 0; i--)
        stack.push(node.childNodes[i]);
  }
  const words = text.join(" ").trim().split(/\s+/);
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += 85)
    chunks.push(words.slice(i, i + 115).join(" "));
  return chunks;
}

const concepts = [
  ["supply", "suppliers", "supplier", "sourcing"],
  ["liquidity", "cash", "financing"],
  ["lawsuit", "litigation", "proceedings"],
  ["competition", "competitors", "competitive"],
  ["foreign", "international", "overseas"],
  ["cybersecurity", "cyber", "breach"],
];
const stop = new Set(
  "a an the is are was were of what how does did has do its in this on to for from it and with by or about as at risks risk company describe explain filing".split(
    " ",
  ),
);
const tokens = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

export function rankPassages(chunks: string[], question: string) {
  const terms = [
    ...new Set(tokens(question).filter((t) => t.length >= 3 && !stop.has(t))),
  ];
  if (!terms.length) return [];
  const bags = chunks.map((c) => new Set(tokens(c)));
  const weights = terms.map((t) =>
    Math.log(1 + chunks.length / (1 + bags.filter((b) => b.has(t)).length)),
  );
  const related = terms.map(
    (t) => concepts.find((group) => group.includes(t)) ?? [],
  );
  return bags
    .map((bag, i) => {
      let matches = 0,
        score = 0;
      terms.forEach((t, j) => {
        if (bag.has(t)) {
          matches++;
          score += weights[j];
        } else if (related[j].some((v) => bag.has(v)))
          score += 0.3 * weights[j];
      });
      return { matches, score, index: i };
    })
    .filter((item) => item.matches >= Math.ceil(terms.length / 2))
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map(({ index }) => ({ passage: index + 1, text: chunks[index] }));
}

async function read(url: string, userAgent: string) {
  if (!(await consumeRequestBudget("sec-http", 2, 1000)))
    throw Error("SEC busy");
  const response = await fetch(url, {
    headers: { "User-Agent": userAgent },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok || !response.body) throw Error("Unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let result = "",
    size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 12000000) {
      await reader.cancel();
      throw Error("Filing too large");
    }
    result += decoder.decode(value, { stream: true });
  }
  return result + decoder.decode();
}

export async function filing(
  cik: string,
  form: "10-K" | "10-Q",
  agent: string,
) {
  const id = cik + form;
  const cached = cache.get(id);
  if (cached && cached.expires > Date.now()) return cached.document;
  const issuer = JSON.parse(
    await read("https://data.sec.gov/submissions/CIK" + cik + ".json", agent),
  );
  if (Number(issuer.cik) !== Number(cik)) throw Error("Issuer mismatch");
  const recent = issuer.filings.recent;
  const i = recent.form.indexOf(form);
  if (i < 0) return null;
  const accession = recent.accessionNumber[i].replaceAll("-", "");
  const file = recent.primaryDocument[i];
  const filed = recent.filingDate[i];
  if (
    !/^\d{18}$/.test(accession) ||
    !/^[-\w.]+\.html?$/i.test(file) ||
    !/^\d{4}-\d\d-\d\d$/.test(filed)
  )
    throw Error("Invalid filing metadata");
  const url =
    "https://www.sec.gov/Archives/edgar/data/" +
    Number(cik) +
    "/" +
    accession +
    "/" +
    file;
  const document = {
    url,
    form,
    filed,
    chunks: narrative(await read(url, agent)),
  };
  if (cache.size >= 8) cache.delete(cache.keys().next().value!);
  cache.set(id, { document, expires: Date.now() + 900000 });
  return document;
}
