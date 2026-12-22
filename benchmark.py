"""Chronological model comparison on historical six-ball draws."""
import numpy as np
from scipy.stats import binom, hypergeom
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from lightgbm import LGBMClassifier
from xgboost import XGBClassifier
import torch
from torch import nn

from analysis import features, holm, indicators, overlap_law

STEP = 60
WARMUP = 100
SIMULATIONS = 10000
SEED = 20261222
LOOKBACK = 12


def interactions(x):
    """For each candidate, past pair/triple counts with the preceding draw."""
    size, n = x.shape
    pairs = np.zeros((n, n), dtype=int)
    triples = np.zeros((n, n, n), dtype=int)
    edges = np.triu_indices(6, 1)
    out = np.zeros((size, n, 4))
    for t in range(1, size):
        last = np.flatnonzero(x[t-1])
        # Only distinct balls are counted. Diagonals remain zero.
        u, v = last[edges[0]], last[edges[1]]
        pairs[u, v] += 1
        pairs[v, u] += 1
        for i in last:
            mask = (u != i) & (v != i)
            triples[i, u[mask], v[mask]] += 1
        p = pairs[:, last]
        q = triples[:, u, v]
        out[t] = np.column_stack([p.mean(1), p.max(1), q.mean(1), q.max(1)]) / t
    return out


def sequence_data(x):
    # The sequence ending at t-1 is used for target t.
    padded = np.pad(x, ((LOOKBACK, 0), (0, 0)))
    windows = np.lib.stride_tricks.sliding_window_view(padded, LOOKBACK, axis=0)[:-1]
    return torch.tensor(windows.copy(), dtype=torch.float32).unsqueeze(-1)


def lstm_scores(seq, x, start, stop, end):
    torch.manual_seed(SEED)
    n = x.shape[1]
    net = nn.LSTM(1, 6, batch_first=True)
    head = nn.Linear(6, 1)
    nn.init.constant_(head.bias, np.log(6/(n-6)))
    opt = torch.optim.Adam([*net.parameters(), *head.parameters()], lr=.01)
    loss_fn = nn.BCEWithLogitsLoss()
    train = seq[start:stop].flatten(0, 1)
    labels = torch.tensor(x[start:stop].ravel(), dtype=torch.float32)

    def logits(data):
        _, (hidden, _) = net(data)
        return head(hidden[0]).flatten()

    for _ in range(3):
        for idx in torch.randperm(len(labels)).split(2048):
            opt.zero_grad()
            loss_fn(logits(train[idx]), labels[idx]).backward()
            opt.step()
    with torch.no_grad():
        return torch.sigmoid(logits(seq[stop:end].flatten(0, 1))).numpy().reshape(-1, n)


def fit_block(x, design, seq, start, stop, end):
    train = design[start:stop].reshape(-1, design.shape[-1])
    test = design[stop:end].reshape(-1, design.shape[-1])
    y = x[start:stop].ravel()
    n = x.shape[1]
    models = {
        'Logistic V2': make_pipeline(StandardScaler(), LogisticRegression(max_iter=500)),
        'Random Forest': RandomForestClassifier(n_estimators=40, max_depth=6,
            min_samples_leaf=40, n_jobs=2, random_state=SEED),
        'XGBoost': XGBClassifier(n_estimators=40, max_depth=3, learning_rate=.06,
            tree_method='hist', n_jobs=2, random_state=SEED),
        'LightGBM': LGBMClassifier(n_estimators=40, num_leaves=8, min_child_samples=60,
            learning_rate=.06, verbosity=-1, n_jobs=2, deterministic=True,
            force_col_wise=True, random_state=SEED)
    }
    scores = {}
    for name, model in models.items():
        model.fit(train, y)
        prob = (model.booster_.predict(test, num_threads=2) if name=='LightGBM'
                else model.predict_proba(test)[:, 1])
        scores[name] = prob.reshape(-1, n)
    scores['LSTM'] = lstm_scores(seq, x, start, stop, end)
    # Exchangeable beta prior with mean 6/n and strength 100 draws.
    # Update after each observed draw inside this block.
    counts = np.vstack([np.zeros(n), x[start:end].cumsum(0)])
    seen = np.arange(stop-start, end-start)
    scores['Bayes'] = (counts[seen] + WARMUP*6/n)/(seen[:, None]+WARMUP)
    scores['Ensemble'] = np.mean(list(scores.values()), axis=0)
    return scores


def walk_forward(x, cut, window=None, step=STEP):
    if cut <= WARMUP or cut >= len(x):
        raise ValueError('Invalid train/test split')
    torch.set_num_threads(2)
    design = np.concatenate([features(x), interactions(x)], axis=2)
    seq = sequence_data(x)
    predictions, blocks = {}, []
    for stop in range(cut, len(x), step):
        end = min(len(x), stop+step)
        start = max(WARMUP, stop-window) if window else WARMUP
        blocks.append([start, stop, end])
        for name, scores in fit_block(x, design, seq, start, stop, end).items():
            predictions.setdefault(name, []).append(scores)
    return {name: np.vstack(parts) for name, parts in predictions.items()}, blocks


def simulation(n, count):
    rng = np.random.default_rng(SEED + n + count)
    # Each conditional overlap follows Hypergeom(n,6,6). Sampling overlaps
    # directly is equivalent to simulating independent random six-ball sets.
    samples = rng.hypergeometric(6, n-6, 6, (SIMULATIONS, count))
    means = samples.mean(1)
    rates = (samples >= 3).mean(1)
    law = hypergeom.pmf(np.arange(7), n, 6, 6)
    def interval(values):
        return np.quantile(values, [.025, .975], method='inverted_cdf').tolist()
    return dict(trials=SIMULATIONS, mean=means.mean(), band=interval(means),
                rate=rates.mean(), rateBand=interval(rates), hist=law.tolist(),
                observed=(np.bincount(samples.ravel(), minlength=7)/samples.size).tolist())


def result(y, choices, brier):
    count, n = y.shape
    picks = np.asarray(choices)
    hits = np.take_along_axis(y, picks-1, axis=1).sum(axis=1)
    hist = np.bincount(hits, minlength=7)
    wins = int(hist[3:].sum())
    return dict(choices=picks.tolist(), hist=hist.tolist(), hits=hits.tolist(),
                actual=hits.mean(), wins=wins, brier=float(brier),
                p=overlap_law(n, count)[hits.sum():].sum(),
                p3=binom.sf(wins-1, count, hypergeom.sf(2, n, 6, 6)))


def compare(rows, n, v1):
    x = indicators(np.array([r[2][:6] for r in rows]), n)
    cut = v1['cut']
    y = x[cut:]
    runs = {}
    for window in ([None, 300] if len(x)>500 else [None]):
        scores, blocks = walk_forward(x, cut, window)
        models = {}
        for name, prob in scores.items():
            if not np.isfinite(prob).all() or prob.min()<0 or prob.max()>1:
                raise ValueError('Invalid scores: '+name)
            choices = np.argsort(-prob, axis=1, kind='stable')[:, :6]+1
            models[name] = result(y, choices, np.mean((prob-y)**2))
        runs[str(window or 0)] = dict(blocks=blocks, models=models)
    return dict(runs=runs, reference=result(y,v1['choices'],v1['brier']),
                simulation=simulation(n,len(y)), step=STEP)


def correct_all(datasets):
    # One family for all games, scopes, windows, models and two endpoints.
    # The fixed V1 reference occurs only once per game/scope.
    tests = []
    for game in datasets.values():
        for report in game['reports'].values():
            b = report['benchmark']
            tests.append(b['reference'])
            for run in b['runs'].values():
                tests.extend(run['models'].values())
    adjusted = holm([m[k] for m in tests for k in ('p','p3')]).reshape(-1,2)
    for m, (p, p3) in zip(tests, adjusted):
        m.update(adj=p, adj3=p3, tests=len(tests)*2)
