"""Download, reconcile and validate the two public draw archives."""
import csv
import json
import re
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

ROOT = Path(__file__).resolve().parent
DATA = ROOT / 'data'
GAMES = {45: ('mega-6-45', '2016-07-20', (2, 4, 6)),
         55: ('power-655', '2017-08-01', (1, 3, 5))}
GITHUB = 'https://raw.githubusercontent.com/vietvudanh/vietlott-data/main/data/power6{}.jsonl'
ARCHIVE = 'https://www.ketquadientoan.com/tat-ca-ky-xo-so-{}.html'
FIELDS = ['id', 'date', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'bonus', 'source']
SESSION = requests.Session()
SESSION.mount('https://', HTTPAdapter(max_retries=Retry(total=2, backoff_factor=0.5,
                                                       status_forcelist=[429, 502, 503, 504])))


def today():
    return datetime.now(timezone(timedelta(hours=7))).date()


def get(url, **params):
    r = SESSION.get(url, params=params, timeout=25)
    r.raise_for_status()
    return r.content.decode('utf-8-sig')


def archive(n, year):
    end = min(today(), date(year, 12, 31))
    url = ARCHIVE.format(GAMES[n][0])
    html = get(url, datef=f'01-01-{year}', datet=end.strftime('%d-%m-%Y'))
    if end.month == 12 and html.count('home-mini-whiteball') < 120 * 6:
        html = get(url, datef=f'01-01-{year}', datet=f'30-06-{year}')
        html += get(url, datef=f'01-07-{year}', datet=end.strftime('%d-%m-%Y'))
    for tr in re.findall(r'<tr\b.*?</tr>', html, re.S):
        d = re.search(r'(\d\d/\d\d/\d{4})', tr)
        balls = re.findall(r'<span class="home-mini-whiteball[^"]*">\s*(\d+)\s*</span>', tr)
        if d and balls:
            values = list(map(int, balls))
            yield datetime.strptime(d[1], '%d/%m/%Y').date().isoformat(), sorted(values[:6]) + values[6:]


def validate(rows, n):
    previous = ''
    if not rows or rows[0][1] != GAMES[n][1]:
        raise ValueError(f'6/{n}: missing first draw')
    for position, (idx, day, balls, source) in enumerate(rows, 1):
        dt = date.fromisoformat(day)
        if idx != position or day <= previous or dt.weekday() not in GAMES[n][2] or dt > today():
            raise ValueError(f'Invalid sequence or date: {idx}, {day}')
        if (len(balls) != 6 + (n == 55) or len(set(balls)) != len(balls)
                or not all(type(b) is int and 1 <= b <= n for b in balls)
                or balls[:6] != sorted(balls[:6]) or source not in ('A', 'B', 'AB')):
            raise ValueError(f'Invalid draw: {idx}, {day}, {balls}')
        previous = day
    return rows


def path(n):
    return DATA / f'6{n}.csv'


def read(n):
    rows = []
    with path(n).open(encoding='utf-8', newline='') as file:
        reader = csv.reader(file)
        if next(reader, None) != FIELDS:
            raise ValueError(f'Invalid CSV header: {path(n)}')
        for i, d, b1, b2, b3, b4, b5, b6, bonus, src in reader:
            if bool(bonus) != (n == 55):
                raise ValueError(f'Invalid bonus: {d}')
            values = [b1, b2, b3, b4, b5, b6] + ([bonus] if bonus else [])
            rows.append((int(i), d, list(map(int, values)), src))
    return validate(rows, n)


def fetch(n, full=False):
    old = read(n) if path(n).exists() else []
    a, b = {}, {}
    for line in get(GITHUB.format(n)).splitlines():
        if not line.strip():
            continue
        item = json.loads(line)
        idx, day, balls = int(item['id']), item['date'], item['result']
        # The upstream Power archive contains a six-ball Mega record under #944.
        if (n, idx, day, balls) == (55, 944, '2022-09-23', [1, 12, 21, 28, 30, 44]):
            continue
        if day in a:
            raise ValueError(f'Duplicate date in A: {day}')
        a[day] = (idx, balls)
    if not a:
        raise ValueError('Empty archive A')
    start = GAMES[n][1] if full or not old else old[-1][1]
    for _, day, balls, src in old:
        if not full and 'B' in src:
            b[day] = balls
    for year in range(int(start[:4]), today().year + 1):
        print('6/', n, ' B ', year, flush=True)
        for day, balls in archive(n, year):
            if day in b and balls != b[day]:
                raise ValueError(f'Conflict in B: {day}')
            b[day] = balls
    rows = []
    for idx, day in enumerate(sorted(a.keys() | b.keys()), 1):
        if day in a:
            aid, balls = a[day]
            if aid != idx or (day in b and b[day] != balls):
                raise ValueError(f'Conflict: 6/{n} {day} #{idx}: A={a[day]}, B={b.get(day)}')
            src = 'AB' if day in b else 'A'
        else:
            balls, src = b[day], 'B'
        rows.append((idx, day, balls, src))
    validate(rows, n)
    if len(rows) < len(old) or any(x[:3] != y[:3] for x, y in zip(old, rows)):
        raise ValueError('Historical data changed. Review before replacing local files.')
    print(n, len(rows), rows[0], rows[-1], 'matched', sum(r[3]=='AB' for r in rows))
    return rows


def update(full=False):
    batches = {n: fetch(n, full) for n in GAMES}
    for n, rows in batches.items():
        tmp = path(n).with_suffix('.tmp')
        with tmp.open('w', encoding='utf-8', newline='') as f:
            writer = csv.writer(f, lineterminator='\n')
            writer.writerow(FIELDS)
            for idx, day, balls, src in rows:
                writer.writerow([idx, day, *balls, *([''] if n == 45 else []), src])
        tmp.replace(path(n))


if __name__ == '__main__':
    update(True)
