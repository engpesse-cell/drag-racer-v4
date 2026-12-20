import json, sys, datetime as dt, re
from collections import defaultdict

P = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
now = dt.datetime.now(dt.timezone.utc)
corte = now - dt.timedelta(hours=3)

recs = []
bad = 0
with open(P, encoding="utf-8", errors="replace") as f:
    for i, line in enumerate(f, 1):
        line = line.strip()
        if not line:
            continue
        try:
            recs.append(json.loads(line))
        except Exception:
            bad += 1

def ts(r):
    s = r.get("_servidor_quando") or r.get("ambiente", {}).get("quando")
    try:
        return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception:
        return None

print("now_utc", now.isoformat(timespec="seconds"), "corte_utc", corte.isoformat(timespec="seconds"))
print("linhas", len(recs), "invalidas", bad)

# sessões cujo UA é do dono
donos = {}
for r in recs:
    ua = r.get("_ua") or r.get("ambiente", {}).get("ua") or ""
    if "Macintosh" in ua or "iPhone" in ua:
        donos.setdefault(r.get("sessao"), ua)

print("sessoes_dono_no_arquivo", len(donos))
for s, ua in donos.items():
    print("  ", s, "|", ua[:70])
