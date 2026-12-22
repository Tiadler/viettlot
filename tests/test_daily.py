import unittest
from build import from_database
from daily import leader, next_day, predict


class DailyTests(unittest.TestCase):
    def test_regular_schedule(self):
        self.assertEqual(next_day('2026-12-20',45),'2026-12-23')
        self.assertEqual(next_day('2026-12-22',55),'2026-12-24')
        self.assertEqual(next_day('2026-12-26',55),'2026-12-29')
        self.assertEqual(next_day('2027-12-31',45),'2028-01-02')

    def test_daily_ranking_and_reproduction(self):
        for key, data in from_database().items():
            rows=data['rows']
            report=data['reports'][str(len(rows))]
            b=report['benchmark']
            name, record=leader(report)
            models=[*b['runs']['0']['models'].values(),b['reference']]
            self.assertEqual(record['wins'],max(r['wins'] for r in models))
            pick=report['nextDraw']
            self.assertEqual(pick['model'],name)
            self.assertEqual(pick['id'],rows[-1][0]+1)
            self.assertEqual(pick['last'],rows[-1][1])
            self.assertEqual(len(set(pick['balls'])),6)
            self.assertEqual(pick['balls'],sorted(pick['ranked']))
            self.assertTrue(1<=min(pick['balls'])<=max(pick['balls'])<=int(key))
            self.assertEqual(predict(rows,int(key),report),pick)
