import { Workspace } from "./workspace";
import { ModelReport } from "./report";
import "./lab.css";

export const metadata = { title: "Investment lab" };

export default async function Lab({
  searchParams,
}: {
  searchParams: Promise<{ symbol?: string }>;
}) {
  const { symbol } = await searchParams;
  return (
    <div className="lab mx-auto max-w-[1440px] px-4 py-7 sm:px-8">
      <header className="mb-6">
        <p className="text-xs font-semibold tracking-[.2em] text-accent">
          EQUITY RESEARCH
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Investment lab
        </h1>
        <p className="mt-2">
          Compare filings, test portfolio decisions and inspect the evidence
          behind risk forecasts.
        </p>
        <nav className="mt-4 flex flex-wrap gap-5" aria-label="Lab sections">
          <a href="#compare">Stock comparison</a>
          <a href="#portfolio">Portfolio scenarios</a>
          <a href="#models">Regional risk models</a>
        </nav>
      </header>
      <Workspace
        key={symbol}
        initial={typeof symbol === "string" ? symbol.slice(0, 80) : ""}
      />
      <ModelReport />
    </div>
  );
}
