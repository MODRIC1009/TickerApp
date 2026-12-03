import { TradingViewChart } from "@/components/market-data/tradingview-chart";
export default function ChartsPage() {
  return <section className="space-y-5 p-5"><h1 className="text-3xl font-semibold">Market charts</h1><p className="text-muted">Search stocks and exchanges inside the chart. Availability and delays are determined by TradingView.</p><TradingViewChart /></section>;
}
