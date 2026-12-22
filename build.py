"""Build the portable, offline report. Only --update/--full contact data sources."""
import argparse
import json
import os
import sqlite3
import webbrowser
from contextlib import closing

# Avoid expensive thread pools for the small linear models.
os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["MKL_NUM_THREADS"] = "1"

from history import GAMES, ROOT, read, update
from analysis import analyze
from daily import add_picks


def save_database(datasets):
    """Materialize the same inputs and results for local SQL analysis."""
    file = ROOT / 'data' / 'vietlott.sqlite3'
    con = sqlite3.connect(file)
    try:
        with con:
            con.execute('''CREATE TABLE IF NOT EXISTS draws (
                game INTEGER, id INTEGER, date TEXT, bonus INTEGER, source TEXT,
                PRIMARY KEY(game,id), UNIQUE(game,date))''')
            con.execute('''CREATE TABLE IF NOT EXISTS main_numbers (
                game INTEGER, id INTEGER, number INTEGER, PRIMARY KEY(game,id,number))''')
            con.execute('''CREATE TABLE IF NOT EXISTS reports (
                game INTEGER, scope INTEGER, result TEXT, PRIMARY KEY(game,scope))''')
            con.execute('DELETE FROM reports')
            con.execute('DELETE FROM main_numbers')
            con.execute('DELETE FROM draws')
            for key, data in datasets.items():
                game = int('6'+key)
                con.executemany('INSERT INTO draws VALUES (?,?,?,?,?)',
                    [(game,i,d,b[6] if len(b)==7 else None,s) for i,d,b,s in data['rows']])
                con.executemany('INSERT INTO main_numbers VALUES (?,?,?)',
                    [(game,i,num) for i,_,b,_ in data['rows'] for num in b[:6]])
                con.executemany('INSERT INTO reports VALUES (?,?,?)',
                    [(game,int(k),json.dumps(v,allow_nan=False)) for k,v in data['reports'].items()])
    finally:
        con.close()


def build():
    from benchmark import compare, correct_all
    datasets = {}
    for n in GAMES:
        rows = read(n)
        reports = {}
        for limit in (len(rows), 500, 200):
            print(f'6/{n} | {limit} draws | training V2...', flush=True)
            report = analyze(rows[-limit:], n)
            report['benchmark'] = compare(rows[-limit:], n, report['ai'])
            reports[str(limit)] = report
            print(f'6/{n} | {limit} draws | uniform p={report["uniform"]:.4f} | '
                  f'V1 hits={report["ai"]["actual"]:.4f}, p={report["ai"]["p"]:.4f}', flush=True)
        datasets[str(n)] = dict(rows=rows, reports=reports)
    correct_all(datasets)
    add_picks(datasets)
    save_database(datasets)
    return render(datasets)


def from_database():
    datasets = {}
    with closing(sqlite3.connect((ROOT / 'data' / 'vietlott.sqlite3').as_uri()+'?mode=ro', uri=True)) as con:
        for n in GAMES:
            rows = read(n)
            stored = con.execute('''SELECT d.id, d.date, b.number, d.bonus, d.source
                FROM draws d JOIN main_numbers b USING(game,id)
                WHERE d.game=? ORDER BY d.id, b.number''', (600+n,)).fetchall()
            if stored != [(i,d,v,b[6] if n==55 else None,s) for i,d,b,s in rows for v in b[:6]]:
                raise ValueError('CSV differs from SQLite. Rebuild before rendering.')
            reports = {str(k):json.loads(v) for k,v in con.execute(
                'SELECT scope,result FROM reports WHERE game=?', (600+n,))}
            if not all('benchmark' in reports[str(k)] for k in (len(rows),500,200)):
                raise ValueError('Run the full build first.')
            datasets[str(n)] = dict(rows=rows, reports=reports)
    return datasets


def render(datasets):
    payload = json.dumps(datasets, ensure_ascii=False, allow_nan=False, separators=(',', ':'))
    def template(name):
        return (ROOT / 'web' / name).read_text(encoding='utf-8')
    html = template('template.html').replace('/*CSS*/', template('style.css')+'\n'+template('home.css'))
    scripts = '\n'.join(template(name) for name in ('benchmark.js','home.js','app.js'))
    html = html.replace('/*DATA*/', payload.replace('<', r'\u003c')).replace('/*JS*/', scripts)
    target = ROOT / 'index.html'
    tmp = target.with_suffix('.tmp')
    tmp.write_text(html, encoding='utf-8')
    tmp.replace(target)
    return target


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--update', action='store_true', help='Refresh the latest data')
    mode.add_argument('--full', action='store_true', help='Recheck both online archives')
    mode.add_argument('--render', action='store_true', help='Reuse the stored model results')
    mode.add_argument('--daily', action='store_true', help='Refresh data and reuse unchanged results')
    parser.add_argument('--open', action='store_true', help='Open the report in your browser')
    args = parser.parse_args()
    if args.update or args.full or args.daily:
        update(args.full)
    if args.daily:
        try:
            cached = from_database()
        except (ValueError, sqlite3.Error, KeyError):
            file = build()
        else:
            if any('nextDraw' not in g['reports'][str(len(g['rows']))] for g in cached.values()):
                add_picks(cached)
                save_database(cached)
            file = render(cached)
    else:
        file = render(from_database()) if args.render else build()
    if args.open:
        webbrowser.open(file.as_uri())
