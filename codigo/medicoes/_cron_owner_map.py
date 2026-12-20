import json, datetime as dt, re
from collections import defaultdict, OrderedDict

P = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
now = dt.datetime.now(dt.timezone.utc)
corte = now - dt.timedelta(hours=3)

recs = []
with open(P, encoding="utf-8", errors="replace") as f:
    for line in f:
        line = line.strip()
        if line:
            try: recs.append(json.loads(line))
            except Exception: pass

def ts(r):
    s = r.get("_servidor_quando")
    try: return dt.datetime.fromisoformat(s.replace("Z","+00:00"))
    except Exception: return None

# UAs únicos
uas = OrderedDict()
for r in recs:
    ua = r.get("_ua") or ""
    uas.setdefault(ua, 0)
    uas[ua]+=1
print("=== UAs UNICOS ===")
for ua,c in uas.items():
    print(f"{c:6d}  {ua}")

sess = defaultdict(list)
for r in recs:
    sess[r.get("sessao")].append(r)

print("\n=== SESSOES totais", len(sess), "===")
rows=[]
for s, rs in sess.items():
    rs.sort(key=lambda r: ts(r) or now)
    ua = rs[0].get("_ua") or ""
    t0, t1 = ts(rs[0]), ts(rs[-1])
    if t0 is None: continue
    dono = ("Macintosh" in ua or "iPhone" in ua) and "Headless" not in ua
    rows.append((t0, t1, s, dono, ua, len(rs), rs[0].get("tipo")))
rows.sort()
print("\n=== LINHA DO TEMPO (todas) ===")
for t0,t1,s,dono,ua,n,tipo in rows:
    dur=(t1-t0).total_seconds()
    flag = "DONO" if dono else "----"
    print(f"{t0.strftime('%H:%M:%S')} -> {t1.strftime('%H:%M:%S')} ({dur:7.1f}s) {flag} {s:16s} n={n:4d} ini={tipo} ua={'iPhone' if 'iPhone' in ua else ('Mac' if 'Macintosh' in ua else ('Headless' if 'Headless' in ua else 'outro'))}")
