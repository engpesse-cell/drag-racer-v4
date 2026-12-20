import json, collections, datetime

PATH = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
NOW = datetime.datetime(2026, 11, 17, 6, 37, 54, tzinfo=datetime.timezone.utc)
CUT = NOW - datetime.timedelta(hours=3)

rows = []
for ln, line in enumerate(open(PATH), 1):
    line = line.strip()
    if not line:
        continue
    try:
        d = json.loads(line)
    except Exception:
        continue
    ts = d.get('_servidor_quando')
    if not ts:
        continue
    t = datetime.datetime.fromisoformat(ts)
    d['_t'] = t
    d['_ln'] = ln
    rows.append(d)

print('total rows', len(rows))
print('cut (UTC)', CUT.isoformat(), ' now', NOW.isoformat())

owner = [d for d in rows if 'Macintosh' in (d.get('_ua') or '') or 'iPhone' in (d.get('_ua') or '')]
print('owner rows total', len(owner))
if owner:
    print('owner range', owner[0]['_t'].isoformat(), '->', owner[-1]['_t'].isoformat())

rec = [d for d in owner if d['_t'] >= CUT]
print('owner rows last3h', len(rec))

sess = collections.OrderedDict()
for d in rec:
    sess.setdefault(d.get('sessao'), []).append(d)

print('sessions last3h:', list(sess.keys()))
for s, ev in sess.items():
    ev.sort(key=lambda x: x['_t'])
    print('---', s, 'n=', len(ev), ev[0]['_t'].strftime('%H:%M:%S'), '->', ev[-1]['_t'].strftime('%H:%M:%S'),
          'dur=', round((ev[-1]['_t'] - ev[0]['_t']).total_seconds(), 1), 'ua=', ev[0].get('_ua'))
