"""Independent Python standard-library oracle. Synthetic data, NOT calibration.
Regenerate: python scripts/generate-risk-reference.py
Conventions: sample volatility, 252 sessions, type-7 quantile, worst ceil(5%) tail.
"""
import json
import math
import random
import statistics as stats
from pathlib import Path

rng = random.Random(20261207)
cases = []
for name, beta, shock in [("ordinary", 0.7, 0), ("crash", 1.4, -0.35), ("inverse", -0.8, 0)]:
    benchmark = [rng.gauss(0.0002, 0.012) for _ in range(120)]
    returns = [beta * r + rng.gauss(0, 0.004) for r in benchmark]
    returns[85] += shock
    wealth = [1.0]
    for r in returns:
        wealth.append(wealth[-1] * (1 + r))
    drawdowns = [1 - value / max(wealth[:i + 1]) for i, value in enumerate(wealth)]
    q = stats.quantiles(returns, n=100, method="inclusive")[4]
    expected = {
        **{f"volatility{n}d": stats.stdev(returns[-n:]) * math.sqrt(252) for n in (30, 60, 90)},
        "beta": stats.covariance(returns, benchmark) / stats.variance(benchmark),
        "correlation": stats.correlation(returns, benchmark),
        "downsideDeviation": math.sqrt(stats.mean(min(r, 0) ** 2 for r in returns) * 252),
        "maxDrawdown": max(drawdowns), "currentDrawdown": drawdowns[-1],
        "var95": max(0, -q),
        "cvar95": max(0, -stats.mean(sorted(returns)[:math.ceil(len(returns) * 0.05)])),
        "momentum30d": math.prod(1 + r for r in returns[-30:]) - 1,
    }
    cases.append({"name": name, "returns": returns, "benchmarkReturns": benchmark, "expected": expected})
target = Path(__file__).resolve().parents[1] / "packages/analytics/src/risk-reference.json"
target.write_text(json.dumps(cases, indent=2) + "\n", encoding="utf-8")
print(f"Generated {len(cases)} independent synthetic reference cases.")
