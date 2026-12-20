import json, re
from datetime import datetime, timedelta, timezone

P = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
now = datetime.now(timezone.utc)
cut = now - timedelta(hours=3)

recs = []
bad = 0
for line in open(P, encoding="utf-8"):
    line = line.strip()
    if not line:
        continue
    try:
        recs.append(json.loads(line))
    except Exception:
        bad += 1

def ts(r):
    return datetime.fromisoformat(r["_servidor_quando"])

print("total linhas:", len(recs), "corrompidas:", bad)
print("agora UTC:", now.isoformat(timespec="seconds"), " corte 3h:", cut.isoformat(timespec="seconds"))
print("primeiro registro:", ts(recs[0]).isoformat(), " ultimo:", ts(recs[-1]).isoformat())

uas = {}
for r in recs:
    u = r.get("_ua", "")
    uas[u] = uas.get(u, 0) + 1
print("\n=== UAs distintos ===")
for u, n in sorted(uas.items(), key=lambda x: -x[1]):
    print(f"{n:6d}  {u[:110]}")

def is_owner(r):
    u = r.get("_ua", "") + " " + str(r.get("ambiente", {}).get("ua", ""))
    return ("Macintosh" in u) or ("iPhone" in u)

own = [r for r in recs if is_owner(r)]
print("\nregistros do dono (todo o arquivo):", len(own))
if own:
    sessoes = {}
    for r in own:
        sessoes.setdefault(r.get("sessao", "?"), []).append(r)
    print("sessoes do dono:", len(sessoes))
    for s, rs in sessoes.items():
        rs.sort(key=ts)
        print(f"  {s}: {ts(rs[0]).isoformat()} -> {ts(rs[-1]).isoformat()}  ({len(rs)} regs)")

own3 = [r for r in own if ts(r) >= cut]
print("\nregistros do dono nas ultimas 3h:", len(own3))
s3 = {}
for r in own3:
    s3.setdefault(r.get("sessao", "?"), []).append(r)
print("sessoes do dono nas ultimas 3h:", list(s3.keys()))
