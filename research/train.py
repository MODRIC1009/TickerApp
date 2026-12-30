"""Reproducible expanding-window experiments. Run from repository root."""
import os
for var in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[var] = "1"

import hashlib
import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
import shap
from scipy.stats import chi2
from scipy.special import xlogy
from sklearn.cluster import KMeans
from sklearn.mixture import GaussianMixture
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import TimeSeriesSplit
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier, RandomForestRegressor
from sklearn.metrics import average_precision_score, f1_score, log_loss, brier_score_loss
from hmmlearn.hmm import GaussianHMM
from lightgbm import LGBMClassifier
from xgboost import XGBClassifier
from pipeline import ROOT, STORE, ingest, features, targets

SEED = 41


def models():
    return {
        "Logistic": make_pipeline(StandardScaler(), LogisticRegression(C=.1)),
        "Random forest": RandomForestClassifier(n_estimators=64, min_samples_leaf=60, random_state=SEED),
        "Gradient boosting": GradientBoostingClassifier(n_estimators=50, max_depth=2, random_state=SEED),
        "LightGBM": LGBMClassifier(n_estimators=50, num_leaves=8, verbosity=-1, random_state=SEED, n_jobs=1),
        **{f"XGBoost d{d}": XGBClassifier(max_depth=d, n_estimators=70, learning_rate=.06,
                                         n_jobs=1, random_state=SEED) for d in (2, 4)}
    }


def metrics(y, p):
    return dict(brier=brier_score_loss(y,p), logLoss=log_loss(y,p,labels=[0,1]),
                averagePrecision=average_precision_score(y,p), f1=f1_score(y,p>=.5,zero_division=0))


def regression(y, p):
    ratio = (np.maximum(y,1e-6)/np.maximum(p,1e-6))**2
    return dict(mae=np.mean(abs(y-p)), rmse=np.sqrt(np.mean((y-p)**2)), qlike=np.mean(ratio-np.log(ratio)-1))


def coverage(b):
    def ll(y, p=None):
        k = y.sum()
        p = k/len(y) if p is None and len(y) else (p or 0)
        return xlogy(k,p)+xlogy(len(y)-k,1-p)
    after, normal = b[1:][b[:-1]], b[1:][~b[:-1]]
    uc = 2*(ll(b)-ll(b,.05))
    ind = 2*(ll(after)+ll(normal)-ll(b[1:]))
    return dict(kupiec=chi2.sf(uc,1), christoffersen=chi2.sf(uc+ind,2),
                after=after.mean() if len(after) else None, normal=normal.mean() if len(normal) else None)


def regimes(r, f, cutoff):
    x = f[["volatility 20","momentum 20"]].dropna()
    train = x.loc[:cutoff]
    scale = StandardScaler().fit(train)
    z = scale.transform(train)
    hmm = GaussianHMM(3, n_iter=100, random_state=SEED).fit(z)
    # Forward filtering only. Viterbi or smoothed probabilities would see later observations.
    state = hmm.startprob_
    path = []
    for emission in hmm._compute_log_likelihood(scale.transform(x)):
        state = state*np.exp(emission-emission.max())
        state /= state.sum()
        path.append(state.argmax())
        state = state@hmm.transmat_
    labels = ["Calm","Active","Stressed"]
    def label(centers, i):
        return labels[np.argsort(centers[:,0]).argsort()[i]]
    last = scale.transform(x.tail(1))
    km = KMeans(3, n_init=10, random_state=SEED).fit(z)
    gm = GaussianMixture(3, random_state=SEED).fit(z)
    breach = (r < r.shift(1).rolling(252).quantile(.05))
    # State known at prior close.
    states = pd.Series([label(hmm.means_,i) for i in path],index=x.index).shift(1)
    test = breach[r.index>cutoff]
    rates = test.groupby(states).agg(["mean","size"])
    shift = f["volatility shift"]
    signals = shift > shift.loc[:cutoff].quantile(.975)
    changes = signals & ~signals.shift(1,fill_value=False)
    return dict(hmm=label(hmm.means_,path[-1]), kmeans=label(km.cluster_centers_,km.predict(last)[0]),
                mixture=label(gm.means_,gm.predict(last)[0]), lastShift=str(changes[changes].index[-1].date()) if changes.any() else None,
                breaches=rates.to_dict("index"), coverage=coverage(test.to_numpy()))


def run():
    frame, manifest = ingest()
    market = frame.mean(axis=1)
    inputs = {k:features(r,market) for k,r in frame.items()}
    f = pd.concat(inputs,names=["region","day"]).swaplevel().sort_index()
    y = pd.concat({k:targets(r) for k,r in frame.items()}).swaplevel().sort_index()
    x = f.loc[y.index].dropna()
    dates = x.index.get_level_values(0).unique()
    results, forecasts, tuning = [], [], []
    for train, test in TimeSeriesSplit(n_splits=3, gap=20).split(dates):
        assert dates[train[-1]] + pd.Timedelta(days=20) < dates[test[0]]
        a, b = x.loc[dates[train]], x.loc[dates[test]]
        ya, yb = y.loc[a.index], y.loc[b.index]
        predictions = {"Base rate":np.full(len(b),ya.event.mean())}
        for name, model in models().items():
            model.fit(a,ya.event)
            predictions[name] = model.predict_proba(b)[:,1].astype(float)
        scores = {k:metrics(yb.event,p) for k,p in predictions.items()}
        tuning.append(scores)
        reg = RandomForestRegressor(n_estimators=48, min_samples_leaf=60, random_state=SEED)
        reg.fit(a, ya[["volatility","downside"]])
        vol, down = reg.predict(b).T
        results.append(dict(trainEnd=str(dates[train[-1]].date()), start=str(dates[test[0]].date()),
                            end=str(dates[test[-1]].date()), rows=len(b), scores=scores,
                            volatility=regression(yb.volatility,vol), baseline=regression(yb.volatility,b["volatility 20"]),
                            downside=regression(yb.downside,down), downsideBase=regression(yb.downside,b.downside)))
        print(results[-1]["end"],scores["XGBoost d2"],flush=True)
    selected = min(("XGBoost d2","XGBoost d4"),key=lambda k:sum(s[k]["brier"] for s in tuning[:-1]))
    p = predictions[selected]
    bins = pd.DataFrame(dict(predicted=p,actual=yb.event)).groupby(np.minimum((p*10).astype(int),9)).agg(
        predicted=("predicted","mean"), observed=("actual","mean"), n=("actual","size"))
    drift = ((b.mean()-a.mean())/a.std().clip(lower=1e-8)).abs().sort_values(ascending=False)
    final = models()[selected].fit(x,y.loc[x.index].event)
    reg.fit(x,y.loc[x.index,["volatility","downside"]])
    latest = f.loc[frame.index[-1]]
    probs = final.predict_proba(latest)[:,1]
    estimates = reg.predict(latest)
    explainer = shap.TreeExplainer(final)
    contributions = explainer(latest)
    importance = np.abs(explainer(b.iloc[::10]).values).mean(axis=0)
    votes = np.array([m.fit(x,y.loc[x.index].event).predict_proba(latest)[:,1] for m in models().values()])
    for i,k in enumerate(latest.index):
        assert np.isclose(contributions.base_values[i]+contributions.values[i].sum(), np.log(probs[i]/(1-probs[i])),atol=.001)
        forecasts.append(dict(region=k, probability=probs[i], band="Elevated" if probs[i]>=.5 else "Moderate" if probs[i]>=.25 else "Lower",
                              low=votes[:,i].min(), high=votes[:,i].max(), volatility=estimates[i,0], downside=estimates[i,1],
                              base=contributions.base_values[i], shap=dict(zip(x.columns,contributions.values[i])),
                              regime=regimes(frame[k],inputs[k],dates[train[-1]])))
    version = hashlib.sha256((manifest["sha256"]+selected).encode()+Path(__file__).read_bytes()+Path(__file__).with_name("pipeline.py").read_bytes()).hexdigest()[:12]
    report = dict(version=version, asOf=str(frame.index[-1].date()), model=selected, provenance=manifest,
                  folds=results, forecasts=forecasts, calibration=bins.to_dict("records"), drift=drift.to_dict(),
                  importance=dict(zip(x.columns,importance)))
    output = json.dumps(report,default=lambda v:v.item(),allow_nan=False,indent=2)
    joblib.dump((final,reg),STORE/f"models-{version}.joblib")
    (STORE/f"run-{version}.json").write_text(output)
    (ROOT/"apps/web/lib/experiment.json").write_text(output+"\n")


if __name__ == "__main__":
    run()
