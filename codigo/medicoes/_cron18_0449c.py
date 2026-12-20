import json, glob, datetime, collections

recs = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, 'r', errors='replace') as fh:
        for ln in fh:
            if 'Macintosh' not in ln and 'iPhone' not in ln:
                continue
            ln = ln.strip()
            if not ln:
                continue
            try:
                recs.append(json.loads(ln))
            except Exception:
                pass

def ts(r):
    a = r.get('ambiente') or {}
    q = a.get('quando') or r.get('_servidor_quando')
    if q:
        try:
            return datetime.datetime.fromisoformat(q.replace('Z', '+00:00'))
        except Exception:
            return None
    return None

recs = [(ts(r), r) for r in recs]
recs = [(t, r) for t, r in recs if t]
recs.sort(key=lambda x: x[0])
agora = datetime.datetime.now(datetime.timezone.utc)
print("total dono (todos):", len(recs))
print("mais antigo:", recs[0][0].isoformat(), "| mais novo:", recs[-1][0].isoformat())
print("agora UTC:", agora.isoformat(), "| corte 3h:", (agora - datetime.timedelta(hours=3)).isoformat())

for corte in (3, 6, 12, 24, 36):
    c = agora - datetime.timedelta(hours=corte)
    s = [x for x in recs if x[0] >= c]
    print(f"janela {corte}h: {len(s)} registros, {len(set(r.get('sessao') for t,r in s))} sessoes")

c = agora - datetime.timedelta(hours=3)
rec_3h = [x for x in recs if x[0] >= c]
sess = collections.OrderedDict()
for t, r in rec_3h:
    sess.setdefault(r.get('sessao'), []).append((t, r))
print("\n=== SESSOES DONO 3H ===", len(sess))
for s, evs in sess.items():
    ua = (evs[0][1].get('ambiente') or {}).get('ua', '')[:80]
    print(s, len(evs), evs[0][0].isoformat(), '->', evs[-1][0].isoformat(), '|', ua)
