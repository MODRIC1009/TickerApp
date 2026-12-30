"""Local, revision-aware research store. No raw series shipped to the web app."""
import hashlib
import json
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
STORE = ROOT / ".vercel"


def ingest(source=STORE / "research-history.json", store=STORE):
    data = json.loads(source.read_text(encoding="utf8"))
    frames = {}
    manifest = {}
    with duckdb.connect(str(store / "history.duckdb")) as db:
        db.execute("CREATE TABLE IF NOT EXISTS returns(region VARCHAR, day DATE, r DOUBLE, PRIMARY KEY(region, day))")
        for record in data["series"]:
            name = record["name"]
            if name in frames or not name.replace("_", "").isalnum():
                raise ValueError("Invalid or duplicate series")
            series = pd.DataFrame(record["observations"])
            dates = pd.DatetimeIndex(pd.to_datetime(series.date, errors="raise"))
            r = pd.Series(series.value.to_numpy(float), index=dates, name=name)
            if (len(r) < 1000 or dates.hasnans or not dates.is_unique or not dates.is_monotonic_increasing
                    or not np.isfinite(r).all() or (r <= -1).any() or dates.diff().max().days > 14):
                raise ValueError(f"Invalid observations in {name}")
            # Index total returns are already adjusted. Never infer split factors from jumps.
            incoming = pd.DataFrame(dict(region=name, day=dates.date, r=r.values))
            db.register("incoming", incoming)
            db.execute("""MERGE INTO returns t USING incoming i ON t.region=i.region AND t.day=i.day
                          WHEN MATCHED AND t.r<>i.r THEN UPDATE SET r=i.r
                          WHEN NOT MATCHED THEN INSERT VALUES (i.region,i.day,i.r)
                          WHEN NOT MATCHED BY SOURCE AND t.region=? THEN DELETE""", [name])
            frames[name] = db.execute("SELECT day,r FROM returns WHERE region=? ORDER BY day", [name]).df().set_index("day").r
            manifest[name] = dict(url=record["sourceUrl"], archive=record["downloadSha256"],
                                  rows=len(r), jumps=int((r.abs() > .15).sum()))
    frame = pd.DataFrame(frames)
    if frame.isna().any().any():
        raise ValueError("Regional calendars differ. Investigate before joining.")
    frame.to_parquet(store / "returns.parquet")
    return frame, dict(source=data["source"], series=manifest, sha256=hashlib.sha256(source.read_bytes()).hexdigest())


def features(r, market):
    price = (1+r).cumprod()
    f = pd.DataFrame(index=r.index)
    for n in (5, 20, 63):
        f[f"volatility {n}"] = r.rolling(n).std()*np.sqrt(252)
        f[f"momentum {n}"] = price.pct_change(n)
    f["drawdown"] = price/price.rolling(63).max()-1
    f["downside"] = np.sqrt((r.clip(upper=0)**2).rolling(20).mean()*252)
    f["RSI"] = r.clip(lower=0).rolling(14).sum()/r.abs().rolling(14).sum().replace(0, np.nan)
    f["MACD"] = (price.ewm(span=12).mean()-price.ewm(span=26).mean())/price
    f["trend"] = price/price.rolling(63).mean()-1
    f["skew"] = r.rolling(63).skew()
    f["kurtosis"] = r.rolling(63).kurt()
    f["market correlation"] = r.rolling(63).corr(market)
    f["volatility shift"] = f["volatility 5"]-f["volatility 63"]
    return f.replace([np.inf, -np.inf], np.nan)


def targets(r):
    future = np.lib.stride_tricks.sliding_window_view(r.to_numpy()[1:], 20)
    path = np.column_stack([np.ones(len(future)), (1+future).cumprod(axis=1)])
    draw = (path/np.maximum.accumulate(path, axis=1)-1).min(axis=1)
    return pd.DataFrame(dict(event=(draw <= -.05).astype(int),
                             volatility=future.std(axis=1, ddof=1)*np.sqrt(252),
                             downside=np.sqrt((np.minimum(0, future)**2).mean(axis=1)*252)),
                        index=r.index[:-20])
