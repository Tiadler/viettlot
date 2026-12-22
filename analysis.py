"""Statistical analysis of six distinct main balls. Indices are zero-based internally."""
from functools import lru_cache
from math import comb

import numpy as np
from scipy.stats import binom, binomtest, chi2, hypergeom
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler


def holm(p):
    p = np.asarray(p, dtype=float)
    order = p.argsort()
    adjusted = np.empty_like(p)
    adjusted[order] = np.minimum(1, np.maximum.accumulate(p[order] * np.arange(len(p), 0, -1)))
    return adjusted


def indicators(balls, n):
    x = np.zeros((len(balls), n), dtype=np.int32)
    x[np.arange(len(balls))[:, None], balls - 1] = 1
    return x


@lru_cache(None)
def sum_law(n):
    # dp[k,s] counts subsets of k distinct balls whose sum is s.
    dp = np.zeros((7, 6*n + 1), dtype=np.int64)
    dp[0, 0] = 1
    for ball in range(1, n+1):
        for k in range(6, 0, -1):
            dp[k, ball:] += dp[k-1, :-ball]
    return dp[6] / comb(n, 6)


def sum_stats(sums, n):
    law = sum_law(n)
    bins = []
    for lo in range(20, 6*n-14, 10):
        hi = min(lo+9, 6*n-15)
        bins.append([max(21, lo), hi, int(((sums>=lo) & (sums<=hi)).sum()),
                     law[lo:hi+1].sum()*len(sums)])
    return dict(mean=sums.mean(), median=np.median(sums), sd=sums.std(ddof=1),
                low=int(sums.min()), high=int(sums.max()), bins=bins)


@lru_cache(100)
def overlap_law(n, count):
    # Under iid uniform draws each lag forms disjoint chains. The conditional
    # overlap distribution is the same for every preceding six-ball set.
    single = hypergeom.pmf(np.arange(7), n, 6, 6)
    result = np.ones(1)
    for _ in range(count):
        result = np.convolve(result, single)
    return result / result.sum()


def lag_tests(x):
    size, n = x.shape
    tests = []
    for lag in range(1, 11):
        hits = int((x[lag:] * x[:-lag]).sum())
        law = overlap_law(n, size-lag)
        p = min(1., 2*min(law[:hits+1].sum(), law[hits:].sum()))
        tests.append(dict(lag=lag, mean=hits/(size-lag), p=p))
    for row, adj in zip(tests, holm([row['p'] for row in tests])):
        row['adj'] = adj
    return tests


def period_test(x, repetitions=4999):
    # Permute entire draws to preserve all within-draw dependencies.
    size, n = x.shape
    cut = size//2
    total = x.sum(axis=0)
    first = x[:cut].sum(axis=0)
    def score(a):
        return ((size*a - cut*total)**2).sum()
    actual = score(first)
    rng = np.random.default_rng(20261222)
    more = 0
    for _ in range(repetitions):
        ix = rng.choice(size, cut, replace=False)
        more += score(x[ix].sum(axis=0)) >= actual
    return dict(cut=cut, first=first.tolist(), last=(total-first).tolist(),
                p=float(more+1)/(repetitions+1), trials=repetitions)


def features(x):
    # Features for draw t exclude the entire row t.
    t = np.arange(len(x))
    cumulative = np.vstack([np.zeros(x.shape[1]), x.cumsum(axis=0)])
    parts = [(cumulative[t]-cumulative[np.maximum(t-window, 0)])/window
             for window in (1, 5, 20, 50, 100)]
    last = np.maximum.accumulate(x*(t[:, None]+1), axis=0)
    gaps = t[:, None] - np.vstack([np.zeros(x.shape[1]), last[:-1]])
    return np.stack([*parts, np.log1p(gaps)], axis=-1)


def backtest(x):
    size, n = x.shape
    cut = size * 7 // 10
    if cut <= 100:
        raise ValueError('Not enough training draws')
    f = features(x)
    model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=500, C=1.0))
    model.fit(f[100:cut].reshape(-1, f.shape[-1]), x[100:cut].ravel())
    prob = model.predict_proba(f[cut:].reshape(-1, f.shape[-1]))[:, 1].reshape(-1, n)
    top = np.argsort(-prob, axis=1, kind='stable')[:, :6]
    hits = np.take_along_axis(x[cut:], top, axis=1).sum(axis=1)
    law = overlap_law(n, len(hits))
    baseline = random_hits(x[cut:])
    return dict(cut=cut, count=len(hits), actual=hits.mean(), random=baseline.mean(),
                expected=36/n, p=law[hits.sum():].sum(), hits=hits.tolist(),
                choices=(top+1).tolist(), baseline=baseline.tolist(),
                brier=np.mean((prob-x[cut:])**2), brier0=(6/n)*(1-6/n))


def random_hits(x):
    rng = np.random.default_rng(42)
    return np.array([row[rng.choice(len(row), 6, replace=False)].sum() for row in x])


def analyze(rows, n):
    balls = np.array([r[2][:6] for r in rows])
    x = indicators(balls, n)
    size = len(x)
    counts = x.sum(axis=0)
    mu = 6*size/n
    # Finite population correction for the six balls drawn without replacement.
    statistic = ((counts-mu)**2).sum()/mu * (n-1)/(n-6)
    raw = [binomtest(int(c), size, 6/n).pvalue for c in counts]
    freq = [[i+1, int(c), p, adj] for i, (c, p, adj) in enumerate(zip(counts, raw, holm(raw)))]
    i, j = np.triu_indices(n, 1)
    pair_counts = (x.T @ x)[i, j]
    chance = 30/(n*(n-1))
    pair_p = holm(binom.sf(pair_counts-1, size, chance))
    pairs = sorted([[int(a+1), int(b+1), int(k), float(p)]
                    for a,b,k,p in zip(i,j,pair_counts,pair_p)], key=lambda v: -v[2])
    def split(selection, group):
        count = selection.sum(axis=1)
        return dict(total=int(count.sum()), hist=np.bincount(count, minlength=7).tolist(),
                    expected=(hypergeom.pmf(np.arange(7),n,group,6)*size).tolist())
    return dict(size=size, freq=freq, uniform=chi2.sf(statistic,n-1), pairs=pairs,
                lags=lag_tests(x), periods=period_test(x), sums=sum_stats(balls.sum(axis=1), n),
                even=split(balls%2==0,n//2), small=split(balls<=n//2,n//2), ai=backtest(x))
