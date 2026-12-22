"""One next-draw selection per game, using only known main numbers."""
from datetime import date, timedelta
from math import comb

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from analysis import features, indicators
from history import GAMES


def next_day(last, n):
    day = date.fromisoformat(last)
    while True:
        day += timedelta(days=1)
        if day.weekday() in GAMES[n][2]:
            return day.isoformat()


def leader(report):
    b = report['benchmark']
    # Compare like-for-like on the same full-history split. Never search shorter
    # scopes or the 300-draw experiment for a more favorable rate.
    candidates = {**b['runs']['0']['models'], 'Logistic V1': b['reference']}
    return min(candidates.items(), key=lambda kv: (
        -kv[1]['wins'], -kv[1]['actual'], kv[1]['brier'], kv[0]))


def predict(rows, n, report):
    name, record = leader(report)
    if len(rows) != report['size']:
        raise ValueError('Daily selection requires the full history.')
    cut = report['ai']['cut']
    # The last row is an unknown target. All feature functions exclude it.
    x = indicators(np.array([r[2][:6] for r in rows]), n)
    x = np.vstack([x, np.zeros((1,n), dtype=x.dtype)])
    if name == 'Logistic V1':
        f = features(x)
        model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=500))
        model.fit(f[100:cut].reshape(-1,f.shape[-1]), x[100:cut].ravel())
        scores = model.predict_proba(f[-1])[:,1]
    else:
        from benchmark import STEP, WARMUP, fit_block, interactions, sequence_data, torch
        torch.set_num_threads(2)
        stop = cut + ((len(rows)-cut)//STEP)*STEP
        design = np.concatenate([features(x),interactions(x)],axis=2)
        forecasts = fit_block(x,design,sequence_data(x),WARMUP,stop,len(x))
        scores = forecasts[name][-1]
    if not np.isfinite(scores).all():
        raise ValueError('Missing model score')
    ranked = (np.argsort(-scores, kind='stable')[:6]+1).tolist()
    return dict(model=name, ranked=ranked, balls=sorted(ranked),
                id=rows[-1][0]+1, date=next_day(rows[-1][1],n), last=rows[-1][1],
                wins=record['wins'], count=report['ai']['count'], adj3=record['adj3'],
                combinations=comb(n,6))


def add_picks(datasets):
    for key, game in datasets.items():
        report = game['reports'][str(len(game['rows']))]
        report['nextDraw'] = predict(game['rows'], int(key), report)
        print('6/'+key, report['nextDraw'], flush=True)
