import json, sys, datetime, collections

P = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
NOW = datetime.datetime(2026, 11, 17, 16, 33, 0, tzinfo=datetime.timezone.utc)
CUT = NOW - datetime.timedelta(hours=3)

rows = []
bad = 0
with open(P, 'r', errors='replace') as f:
    for i, line in enumerate(f, 1):
        line = line.strip()
        if not line:
            continue
        try:
            d = json.loads(line)
        except Exception:
            bad += 1
            continue
        sq = d.get('_servidor_quando')
        if not sq:
            continue
        try:
            ts = datetime.datetime.fromisoformat(sq.replace('Z', '+00:00'))
        except Exception:
            continue
        d['_t'] = ts
        d['_ln'] = i
        rows.append(d)

def is_owner(d):
    ua = (d.get('_ua') or '') + ' ' + ((d.get('ambiente') or {}).get('ua') or '')
    return ('Macintosh' in ua) or ('iPhone' in ua)

owner = [d for d in rows if is_owner(d)]
print('total linhas parsed:', len(rows), 'bad:', bad)
print('owner linhas total dia:', len(owner))
if owner:
    print('owner primeira:', owner[0]['_t'].isoformat(), 'ultima:', owner[-1]['_t'].isoformat())

by = collections.defaultdict(list)
for d in owner:
    by[d.get('sessao', '?')].append(d)

sess = []
for s, v in by.items():
    v.sort(key=lambda x: (x['_t'], x['_ln']))
    sess.append((v[0]['_t'], s, v))
sess.sort()

print('\n=== SESSOES OWNER (ordem cronologica) ===')
for t0, s, v in sess:
    print(f'{s}  inicio={t0.isoformat()}  fim={v[-1]["_t"].isoformat()}  linhas={len(v)}  na_janela={t0 >= CUT}')
