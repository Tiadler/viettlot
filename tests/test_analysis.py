import json
import sqlite3
import unittest
from itertools import combinations
from unittest.mock import patch

import numpy as np

import analysis as stats
from history import DATA, fetch, read, validate


class DrawTests(unittest.TestCase):
    def test_coverage_and_verified_correction(self):
        mega, power = read(45), read(55)
        self.assertGreaterEqual(len(mega), 1604)
        self.assertGreaterEqual(len(power), 1440)
        self.assertEqual(power[943][1:3], ('2023-10-14', [8, 23, 30, 34, 38, 47, 10]))
        self.assertEqual(mega[1543][2], [3, 12, 20, 25, 27, 37])

    def test_validate_integrity(self):
        base = read(55)[:2]
        for bad in [[1,2,3,4,5,6], [1,2,3,4,5,6,6], [1,2,3,4,5,6,56]]:
            with self.assertRaises(ValueError):
                validate([(1,base[0][1],bad,'A')],55)
        with self.assertRaises(ValueError):
            validate([base[0],base[0]],55)

    def test_conflicting_sources(self):
        fake = json.dumps(dict(date='2016-07-20',id=1,result=[1,2,3,4,5,6]))
        with patch('history.get',return_value=fake), patch('history.archive',return_value=[]):
            with self.assertRaisesRegex(ValueError, 'Conflict'):
                fetch(45)

    def test_sqlite_matches_csv(self):
        con=sqlite3.connect((DATA/'vietlott.sqlite3').as_uri()+'?mode=ro',uri=True)
        try:
            for n in (45,55):
                game=600+n
                size=len(read(n))
                for name,expected in [('draws',size),('main_numbers',6*size),('reports',3)]:
                    self.assertEqual(con.execute(f'SELECT count(*) FROM {name} WHERE game=?',(game,)).fetchone()[0],expected)
        finally:
            con.close()


class AnalysisTests(unittest.TestCase):
    def test_sum_law_by_enumeration(self):
        sums = [sum(c) for c in combinations(range(1,11),6)]
        np.testing.assert_allclose(stats.sum_law(10), np.bincount(sums,minlength=61)/len(sums))

    def test_overlap_distribution(self):
        for n in (45,55):
            law = stats.overlap_law(n,25)
            self.assertAlmostEqual(law.sum(),1)
            self.assertAlmostEqual(np.dot(law,np.arange(len(law))),25*36/n)

    def test_holm(self):
        np.testing.assert_allclose(stats.holm([.03,.01,.025,.9]),[.075,.04,.075,.9])

    def test_features_are_causal(self):
        x=stats.indicators(np.array([r[2] for r in read(45)[:300]]),45)
        y=x.copy()
        y[250:]=1-y[250:]
        np.testing.assert_array_equal(stats.features(x)[:251],stats.features(y)[:251])
        self.assertEqual(stats.backtest(x)['choices'][:41],stats.backtest(y)['choices'][:41])

    def test_no_bonus_and_totals(self):
        rows=read(55)[-200:]
        result=stats.analyze(rows,55)
        self.assertEqual(sum(v[1] for v in result['freq']),1200)
        self.assertEqual(sum(v[2] for v in result['pairs']),3000)
        self.assertEqual(sum(v[2] for v in result['sums']['bins']),200)
        self.assertAlmostEqual(sum(v[3] for v in result['sums']['bins']),200)
        self.assertEqual(sum(result['even']['hist']),200)
        self.assertEqual(sum(result['small']['hist']),200)
        self.assertEqual(result['ai']['count'],60)
        self.assertEqual(result['freq'][0][1],sum(1 in r[2][:6] for r in rows))

    def test_bias_detection(self):
        x=np.zeros((200,45),dtype=int)
        x[:100,:6]=1
        x[100:,6:12]=1
        self.assertLess(stats.period_test(x,199)['p'],.05)
        self.assertLess(stats.lag_tests(x)[0]['adj'],.05)


if __name__ == '__main__':
    unittest.main()
