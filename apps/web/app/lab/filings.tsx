import { useState } from "react";

type Evidence = {
  form: string;
  filed: string;
  url: string;
  passages: { text: string; passage: number }[];
};

export function FilingSearch({ cik, symbol }: { cik: string; symbol: string }) {
  const [result, setResult] = useState<Evidence>();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <h3>Search {symbol} filings</h3>
      <p>
        Find matching passages in the latest available filing. Use the linked
        report to check context and tables.
      </p>
      <form
        className="controls"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const form = new FormData(e.currentTarget);
          setBusy(true);
          setResult(undefined);
          setStatus("Retrieving SEC narrative…");
          try {
            const response = await fetch("/api/lab/filing", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                cik,
                form: form.get("form"),
                question: form.get("question"),
              }),
            });
            const data = await response.json();
            if (!response.ok) throw Error(data.error);
            setResult(data);
            setStatus(
              data.passages.length
                ? "Matching excerpts"
                : "Insufficient matching narrative evidence.",
            );
          } catch (error) {
            setStatus(
              error instanceof Error ? error.message : "Filing unavailable.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Report
          <select
            name="form"
            disabled={busy}
            onChange={() => {
              setResult(undefined);
              setStatus("");
            }}
          >
            <option>10-K</option>
            <option>10-Q</option>
          </select>
        </label>
        <label className="min-w-0 grow">
          Topic
          <input
            name="question"
            minLength={3}
            maxLength={220}
            required
            disabled={busy}
            placeholder="Supply chain risks"
            onChange={() => {
              setResult(undefined);
              setStatus("");
            }}
          />
        </label>
        <button disabled={busy}>Find evidence</button>
      </form>
      <p role="status">{status}</p>
      {result && (
        <>
          <a href={result.url}>
            SEC {result.form} filed {result.filed}
          </a>
          {result.passages.map((p) => (
            <blockquote
              key={p.passage}
              className="my-3 border-l-2 border-accent pl-4"
            >
              <small>Passage {p.passage}</small>…{p.text}…
            </blockquote>
          ))}
        </>
      )}
    </div>
  );
}
