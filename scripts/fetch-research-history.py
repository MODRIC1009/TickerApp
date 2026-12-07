"""Download public research series for local diagnostics, never the price feed.
Raw observations stay in ignored .vercel; only aggregate diagnostics are committed.
Source: Kenneth R. French Data Library, international daily 3-factor files.
"""
import csv
import hashlib
import io
import json
import re
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

base = "https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/"
series = []
for region in ["Developed", "Europe", "Japan", "Asia_Pacific_ex_Japan", "North_America"]:
    url = base + region + "_3_Factors_Daily_CSV.zip"
    with urllib.request.urlopen(url, timeout=30) as response:
        archive = response.read()
    with zipfile.ZipFile(io.BytesIO(archive)) as zipped:
        names = [n for n in zipped.namelist() if n.lower().endswith(".csv")]
        if len(names) != 1:
            raise ValueError("Expected exactly one CSV")
        content = zipped.read(names[0]).decode("utf-8-sig")
    observations = []
    for row in csv.reader(io.StringIO(content)):
        if row and re.fullmatch(r"\d{8}", row[0].strip()):
            day = datetime.strptime(row[0].strip(), "%Y%m%d").strftime("%Y-%m-%d")
            if day < "2000-01-01":
                continue
            excess, risk_free = float(row[1]), float(row[4])
            if excess <= -99 or risk_free <= -99:
                raise ValueError("Missing-data sentinel encountered")
            observations.append({"date": day, "value": (excess + risk_free) / 100})
    if len(observations) < 1000:
        raise ValueError("Insufficient historical observations")
    series.append({"name": region, "sourceUrl": url, "downloadSha256": hashlib.sha256(archive).hexdigest(), "observations": observations})
    print(f"{region}: {len(observations)} observations", flush=True)
target = Path(".vercel/research-history.json")
target.parent.mkdir(exist_ok=True)
target.write_text(json.dumps({"source": {"name": "Kenneth R. French Data Library", "downloadedAt": datetime.now(timezone.utc).isoformat(), "units": "decimal USD market total returns: (Mkt-RF + RF)/100", "use": "Local research diagnostics; not an equity price feed or redistribution license"}, "series": series}), encoding="utf-8")
