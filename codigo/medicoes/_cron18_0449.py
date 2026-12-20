import json, glob, datetime, collections

hoje = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=3)

recs = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, 'r', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if not ln or '"Macintosh"' not in ln and '"iPhone"' not in ln:
                continue
            try:
                recs.append(json.loads(ln))
            except Exception:
                pass

def ts(r):
    a = r.get('ambiente') or {}
    q = a.get('quando')
    if q:
        try:
            return datetime.datetime.fromisoformat(q.replace('Z', '+00:00'))
        except Exception:
            pass
    sq = r.get('_servidor_quando')
    if sq:
        try:
            return datetime.datetime.fromisoformat(sq)
        except Exception:
            pass
    return None

recs = [(ts(r), r) for r in recs]
recs = [(t, r) for t, r in recs if t]
recs.sort(key=lambda x: x[0])
print("total registros dono (todos):", len(recs))
if recs:
    print("mais antigo:", recs[0][0].isoformat(), " mais novo:", recs[-1][0].isoformat())
print("corte (3h):", hoje.isoformat())

rec_3h = [(t, r) for t, r in recs if t >= hoje]
print("registros dono nas ultimas 3h:", len(rec_3h))

sess = collections.OrderedDict()
for t, r in rec_3h:
    s = r.get('sessao')
    sess.setdefault(s, []).append((t, r))
print("sessoes dono 3h:", len(sess))
for s, evs in sess.items():
    uas = set((e[1].get('ambiente') or {}).get('ua', '')[:60] for e in evs)
    print("--", s, "n=", len(evs), evs[0][0].isoformat(), "->", evs[-1][0].isoformat(), uas)
