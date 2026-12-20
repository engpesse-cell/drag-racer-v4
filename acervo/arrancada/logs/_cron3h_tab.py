import json, glob, datetime, collections

recs = []
for f in glob.glob('/root/arrancada/logs/acessos-*.jsonl'):
    for l in open(f, encoding='utf-8', errors='replace'):
        if l.strip():
            recs.append(json.loads(l))

def ts(r):
    return datetime.datetime.fromisoformat(r['_servidor_quando'])

def br(x):
    return x - datetime.timedelta(hours=3)

AG = datetime.datetime.now(datetime.timezone.utc)
JAN = AG - datetime.timedelta(hours=3)
sess = collections.defaultdict(list)
for r in recs:
    sess[r['sessao']].append(r)

out = []
for s, ev in sess.items():
    ev.sort(key=ts)
    ua = (ev[-1].get('ambiente') or {}).get('ua', '')
    if not ('Macintosh' in ua or 'iPhone' in ua):
        continue
    if ts(ev[-1]) < JAN:
        continue
    t0, t1 = ts(ev[0]), ts(ev[-1])
    big = [(ts(a), (ts(b) - ts(a)).total_seconds()) for a, b in zip(ev, ev[1:]) if (ts(b) - ts(a)).total_seconds() > 4]
    mx = max(big, key=lambda x: x[1]) if big else None
    out.append(dict(s=s, dev='MAC' if 'Macintosh' in ua else 'IPH',
                    ini=br(t0).strftime('%H:%M:%S'), fim=br(t1).strftime('%H:%M:%S'),
                    dur=round((t1 - t0).total_seconds()), n=len(ev), nb=len(big),
                    maior=(br(mx[0]).strftime('%H:%M:%S'), round(mx[1], 1)) if mx else None,
                    prim=br(big[0][0]).strftime('%H:%M:%S') if big else None))

for o in sorted(out, key=lambda o: o['ini']):
    print(f"{o['s']:16s} {o['dev']:4s} {o['ini']}->{o['fim']} BRT dur={o['dur']:5d}s bat={o['n']:3d} buracos>4s={o['nb']:3d} maior={o['maior']} 1o_em={o['prim']}")
