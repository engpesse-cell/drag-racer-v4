import json, datetime, sys, glob, collections

path = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
agora = datetime.datetime.now(datetime.timezone.utc)
corte = agora - datetime.timedelta(hours=3)

rows = []
bad = 0
for ln in open(path, encoding="utf-8", errors="replace"):
    ln = ln.strip()
    if not ln:
        continue
    try:
        d = json.loads(ln)
    except Exception:
        bad += 1
        continue
    q = d.get("ambiente", {}).get("quando")
    if not q:
        continue
    try:
        t = datetime.datetime.fromisoformat(q.replace("Z", "+00:00"))
    except Exception:
        continue
    d["_t"] = t
    rows.append(d)

rows.sort(key=lambda r: r["_t"])
print("total linhas parseadas:", len(rows), "| ruins:", bad)
print("agora UTC:", agora.isoformat(timespec="seconds"), "| corte:", corte.isoformat(timespec="seconds"))
print("faixa do log:", rows[0]["_t"].isoformat(timespec="seconds"), "->", rows[-1]["_t"].isoformat(timespec="seconds"))

uas = collections.Counter(r["ambiente"].get("ua", "")[:60] for r in rows)
print("\n--- UAs distintas no arquivo inteiro ---")
for u, c in uas.most_common():
    print(f"{c:6d}  {u}")

sess = collections.OrderedDict()
for r in rows:
    sess.setdefault(r.get("sessao"), []).append(r)

print("\n--- sessoes no arquivo inteiro ---")
for s, g in sess.items():
    ua = g[0]["ambiente"].get("ua", "")
    print(f"{s:18s} {g[0]['_t'].isoformat(timespec='seconds')} -> {g[-1]['_t'].isoformat(timespec='seconds')}  n={len(g):4d}  {'DONO' if ('Macintosh' in ua or 'iPhone' in ua) else 'outro'}")
