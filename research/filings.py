"""SEC filing retrieval with local latent semantic embeddings and extractive answers."""
import argparse
import hashlib
import json
import os
import re
import time
import urllib.request
from pathlib import Path

import faiss
import numpy as np
from bs4 import BeautifulSoup
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer

STORE = Path(__file__).resolve().parents[1] / ".vercel" / "filings"


def fetch(url):
    ua = os.environ.get("SEC_USER_AGENT","").strip()
    if not ua:
        raise ValueError("Configure SEC_USER_AGENT with your SEC access identification")
    time.sleep(.65)
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent":ua}), timeout=35) as r:
        data = r.read(20_000_001)
    if len(data)>20_000_000:
        raise ValueError("Document too large")
    return data


def documents(cik):
    if not re.fullmatch(r"[0-9]{1,10}",cik) or not int(cik):
        raise ValueError("Expected a numeric CIK")
    STORE.mkdir(parents=True,exist_ok=True)
    info = json.loads(fetch(f"https://data.sec.gov/submissions/CIK{int(cik):010d}.json"))
    if int(info["cik"])!=int(cik):
        raise ValueError("Issuer mismatch")
    recent = info["filings"]["recent"]
    for form in ("10-K","10-Q"):
        if form not in recent["form"]:
            continue
        i = recent["form"].index(form)
        accession = recent["accessionNumber"][i].replace("-","")
        filename = recent["primaryDocument"][i]
        if not re.fullmatch(r"[0-9]{18}",accession) or not re.fullmatch(r"[a-zA-Z0-9_.-]+\.html?",filename):
            raise ValueError("Unexpected SEC archive identifier")
        url = f"https://www.sec.gov/Archives/edgar/data/{int(cik)}/{accession}/{filename}"
        path = STORE / f"{int(cik)}-{accession}.html"
        if not path.exists():
            path.write_bytes(fetch(url))
        body = path.read_bytes()
        soup = BeautifulSoup(body,"html.parser")
        for tag in soup.find_all(["script","style","ix:header","ix:hidden","table","noscript"]):
            tag.decompose()
        paragraphs = [" ".join(p.stripped_strings) for p in soup.find_all("p")]
        if sum(map(len,paragraphs))<1000:
            paragraphs = [soup.get_text(" ",strip=True)]
        text = " ".join(" ".join(paragraphs).split())
        if len(text)<1000:
            continue
        yield dict(issuer=info["name"],form=form,filed=recent["filingDate"][i],url=url,
                   sha256=hashlib.sha256(body).hexdigest(),text=text)


def retrieve(docs,question):
    # Exact offsets into normalized narrative text. Keep tables out of language retrieval.
    chunks = []
    for i,d in enumerate(docs):
        for match in list(re.finditer(r"\S+",d["text"]))[::130]:
            start=match.start()
            words=d["text"][start:start+2200].split()[:175]
            if len(words)>15:
                chunks.append((i,start," ".join(words)))
    if len(chunks)<3:
        return []
    vectorizer=TfidfVectorizer(stop_words="english",ngram_range=(1,2),sublinear_tf=True,max_features=30000)
    matrix=vectorizer.fit_transform(c[2] for c in chunks)
    query=vectorizer.transform([question])
    if not query.nnz:
        return []
    lexical=(matrix@query.T).toarray().ravel()
    model=TruncatedSVD(n_components=min(64,min(matrix.shape)-1),random_state=41)
    vectors=np.ascontiguousarray(model.fit_transform(matrix),dtype="float32")
    q=np.ascontiguousarray(model.transform(query),dtype="float32")
    faiss.normalize_L2(vectors)
    faiss.normalize_L2(q)
    index=faiss.IndexFlatIP(vectors.shape[1])
    index.add(vectors)
    scores,ids=index.search(q,len(chunks))
    combined=.55*lexical
    combined[ids[0]]+=.45*scores[0]
    answer=[]
    for j in np.argsort(-combined):
        if lexical[j]<.045 or combined[j]<.18:
            continue
        i,start,chunk=chunks[j]
        doc=docs[i]
        if doc["text"][start:start+len(chunk)]!=chunk:
            raise ValueError("Citation mismatch")
        answer.append({**{k:v for k,v in doc.items() if k!="text"},"offset":start,"excerpt":chunk})
        if len(answer)==3:
            break
    return answer


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("cik")
    parser.add_argument("question")
    args=parser.parse_args()
    hits=retrieve(list(documents(args.cik)),args.question)
    print(json.dumps({"answer":hits or "Insufficient matching narrative evidence."},indent=2))
