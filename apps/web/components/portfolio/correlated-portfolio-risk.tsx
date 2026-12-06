import type { PortfolioRiskGroup } from "@/lib/private-portfolio";
const percent = (value: number) => `${(value * 100).toFixed(2)}%`;

export function CorrelatedPortfolioRisk({ groups }: { groups: PortfolioRiskGroup[] }) {
  if (!groups.length) return null;
  return <section className="space-y-4" aria-label="Portfolio correlation risk">
    <h2 className="text-xl font-semibold">Portfolio risk & diversification</h2>
    <p className="text-sm text-muted">Calculated separately for each currency using aligned historical return periods and current market-value weights. Assumes constant-weight rebalancing, 252 periods per year, and no fees. This is a historical scenario, not your account’s realized performance or a forecast. Demo prices produce demo results.</p>
    {groups.map(({ currency, result, error }) => <article key={currency} className="glass-panel rounded-2xl p-5">
      <h3 className="font-semibold">{currency} portfolio</h3>
      {!result ? <p className="mt-3 text-sm text-warning">{error}</p> : <>
        <p className="mt-2 text-xs text-muted">{result.startDate} to {result.endDate} · {result.observations} consecutive aligned periods · longest shared daily segment; gaps longer than four calendar days excluded · all holdings in this currency included</p>
        <dl className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3">
          {[["Annualized volatility", percent(result.annualizedVolatility)], ["Maximum drawdown", percent(result.maxDrawdown)], ["95% historical VaR", percent(result.var95)], ["95% tail loss", percent(result.cvar95)], ["Concentration (HHI)", result.concentration.toFixed(3)], ["Effective holdings", result.effectiveHoldings.toFixed(2)]].map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 font-mono text-lg">{value}</dd></div>)}
        </dl>
        <div className="mt-5 overflow-x-auto"><table className="w-full text-left text-xs"><caption className="mb-2 text-left text-muted">Return correlation matrix · −1 to +1; — means undefined</caption><thead><tr><th scope="col" className="p-2">Security / weight</th>{result.symbols.map(symbol => <th scope="col" key={symbol} className="p-2">{symbol}</th>)}</tr></thead><tbody>{result.symbols.map((symbol, i) => <tr key={symbol} className="border-t border-border"><th scope="row" className="p-2">{symbol} · {percent(result.weights[i])}</th>{result.correlations[i].map((value, j) => <td key={result.symbols[j]} className="p-2 font-mono">{value === null ? "—" : value.toFixed(2)}</td>)}</tr>)}</tbody></table></div>
      </>}
    </article>)}
  </section>;
}
