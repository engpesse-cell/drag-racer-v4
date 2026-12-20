import json, datetime, collections, sys

P = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
recs = []
bad = 0
with open(P, encoding="utf-8", errors="replace") as f:
    for i, ln in enumerate(f, 1):
        ln = ln.strip()
        if not ln:
            continue
        try:
            d = json.loads(ln)
        except Exception:
            bad += 1
            continue
        d["_lineno"] = i
        recs.append(d)

print("linhas json ok:", len(recs), "ruins:", bad)

# UA candidates
def ua_of(r):
    a = r.get("ambiente") or {}
    return (r.get("_ua") or a.get("ua") or "")

uas = collections.Counter()
for r in recs:
    uas[ua_of(r)[:90]] += 1
print("\n=== UAs (top) ===")
for u, c in uas.most_common(12):
    print(c, "|", u)

def ts_of(r):
    s = r.get("_servidor_quando")
    if not s:
        return None
    # 2026-11-17T11:15:26.428529+00:00
    try:
        return datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception:
        return None

owned = [r for r in recs if ("Macintosh" in ua_of(r) or "iPhone" in ua_of(r))]
print("\nregistros dono (Macintosh/iPhone):", len(owned))
sess = collections.Counter(r.get("sessao") for r in owned)
for s, c in sess.most_common():
    tss = [ts_of(r) for r in owned if r.get("sessao") == s and ts_of(r)]
    print(f"  sessao={s} n={c} primeiro_srv={min(tss) if tss else None} ultimo_srv={max(tss) if tss else None}")

agora = max([ts_of(r) for r in recs if ts_of(r)])
print("\nAGORA (max _servidor_quando):", agora.isoformat())
print("corte 3h:", (agora - datetime.timedelta(hours=3)).isoformat())
