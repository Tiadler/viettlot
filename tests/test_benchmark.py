import unittest
import numpy as np
from analysis import indicators
from benchmark import interactions, sequence_data, walk_forward, simulation
from build import from_database
from history import read


class BenchmarkTests(unittest.TestCase):
    def test_past_only_and_cooccurrence(self):
        x = indicators(np.array([r[2] for r in read(45)[:180]]),45)
        seq = sequence_data(x)
        np.testing.assert_array_equal(seq[170,:,:,0].numpy(),x[158:170].T)
        design = interactions(x)
        self.assertFalse(design[0].any())
        for t in [1,23,175]:
            # Brute force counts of distinct pairs and triples.
            last = np.flatnonzero(x[t-1])
            for i in [last[0],0,12]:
                p = [0 if i==j else (x[:t,i]*x[:t,j]).sum() for j in last]
                q = [0 if i in (j,k) else (x[:t,i]*x[:t,j]*x[:t,k]).sum()
                     for j in last for k in last if j<k]
                np.testing.assert_allclose(design[t,i]*t,[np.mean(p),max(p),np.mean(q),max(q)])

    def test_predictions_ignore_current_and_future(self):
        x = indicators(np.array([r[2][:6] for r in read(55)[:175]]),55)
        y=x.copy()
        y[160:]=np.roll(y[160:],4,axis=1)
        original,blocks=walk_forward(x,140,window=40,step=20)
        modified,_=walk_forward(y,140,window=40,step=20)
        self.assertEqual(blocks,[[100,140,160],[120,160,175]])
        self.assertEqual(len(original),7)
        for name,scores in original.items():
            np.testing.assert_allclose(scores[:21],modified[name][:21],err_msg=name,atol=1e-7)
            self.assertEqual(scores.shape,(35,55))
        np.testing.assert_allclose(original['Ensemble'],np.mean(
            [p for k,p in original.items() if k!='Ensemble'],axis=0))

    def test_monte_carlo_against_exact(self):
        for n in [45,55]:
            s=simulation(n,100)
            self.assertEqual(s['trials'],10000)
            self.assertAlmostEqual(s['mean'],36/n,delta=.004)
            np.testing.assert_allclose(s['observed'],s['hist'],atol=.002)
            self.assertLess(s['band'][0],36/n)
            self.assertGreater(s['band'][1],36/n)

    def test_all_historical_predictions(self):
        for key,g in from_database().items():
            for size,r in g['reports'].items():
                rows=g['rows'][-int(size):]
                b=r['benchmark']
                cut=r['ai']['cut']
                results=[b['reference']]
                self.assertEqual(b['reference']['hits'],r['ai']['hits'])
                self.assertEqual(len(b['runs']),2 if len(rows)>500 else 1)
                for w,run in b['runs'].items():
                    self.assertEqual(len(run['models']),7)
                    cursor=cut
                    for i,j,k in run['blocks']:
                        self.assertEqual(j,cursor)
                        self.assertEqual(i,100 if w=='0' else max(100,j-int(w)))
                        self.assertLessEqual(k-j,60)
                        cursor=k
                    self.assertEqual(cursor,len(rows))
                    results.extend(run['models'].values())
                for v in results:
                    self.assertGreaterEqual(v['adj'],v['p'])
                    self.assertGreaterEqual(v['adj3'],v['p3'])
                    self.assertEqual(v['tests'],124)
                    self.assertEqual(len(v['choices']),len(rows)-cut)
                    hits=[]
                    for pick,row in zip(v['choices'],rows[cut:]):
                        self.assertEqual(len(set(pick)),6)
                        self.assertTrue(1<=min(pick)<=max(pick)<=int(key))
                        hits.append(len(set(pick).intersection(row[2][:6])))
                    self.assertEqual(hits,v['hits'])
                    self.assertEqual(np.bincount(hits,minlength=7).tolist(),v['hist'])
                    self.assertEqual(sum(h>=3 for h in hits),v['wins'])
                    self.assertAlmostEqual(np.mean(hits),v['actual'])
