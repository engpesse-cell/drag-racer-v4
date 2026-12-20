import json, datetime, collections, hashlib, os

P = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
recs = []
with open(P, encoding="utf-8", errors="replace") as f:
    for i, ln in enumerate(f, 1):
        ln = ln.strip()
        if not ln: continue
        try: d = json.loads(ln)
        except Exception: continue
        d["_lineno"] = i
        recs.append(d)

def ua_of(r):
    a = r.get("ambiente") or {}
    return (r.get("_ua") or a.get("ua") or "")

def ts_of(r):
    s = r.get("_servidor_quando")
    if not s: return None
    try: return datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception: return None

print("=== tipos ===")
print(collections.Counter(r.get("tipo") for r in recs))
print("=== tipos (dono) ===")
print(collections.Counter(r.get("tipo") for r in recs if "Macintosh" in ua_of(r) or "iPhone" in ua_of(r)))

# exemplo de registro sem-id
sem = [r for r in recs if r.get("sessao") == "sem-id"]
print("\n=== exemplo sem-id (chaves) ===")
print(sorted(sem[0].keys()))
for r in sem[:3]:
    c = {k: v for k, v in r.items() if k != "linhas"}
    s = json.dumps(c, ensure_ascii=False)
    print(s[:400])

agora = max(ts_of(r) for r in recs if ts_of(r))
corte = agora - datetime.timedelta(hours=3)

own = [r for r in recs if ("Macintosh" in ua_of(r) or "iPhone" in ua_of(r))
       and isinstance(r.get("ms_desde_abertura"), (int, float))]
own = [r for r in own if ts_of(r) and ts_of(r) >= corte]

grupos = collections.OrderedDict()
for r in sorted(own, key=lambda r: (ts_of(r), r.get("ms_desde_abertura") or 0)):
    grupos.setdefault(r.get("sessao"), []).append(r)

def brt(t): return (t - datetime.timedelta(hours=3)).strftime("%H:%M:%S")

print("\n\n############ TIMELINE POR ms_desde_abertura (relogio do navegador) ############")
for s, rs in grupos.items():
    rs = [r for r in rs if isinstance(r.get("ms_desde_abertura"), (int, float))]
    ms = sorted(set(int(r["ms_desde_abertura"]) for r in rs))
    if not ms: continue
    gaps = [(ms[i-1]/1000.0, (ms[i]-ms[i-1])/1000.0) for i in range(1, len(ms)) if ms[i]-ms[i-1] > 4000]
    serv = sorted(set(ts_of(r) for r in rs if ts_of(r)))
    print("\n--- %s | n_batidas=%d | ms %d..%d (=%.0fs) | srv %s..%s BRT (%.0fs)" % (
        s, len(ms), ms[0], ms[-1], (ms[-1]-ms[0])/1000.0,
        brt(serv[0]), brt(serv[-1]), (serv[-1]-serv[0]).total_seconds()))
    if gaps:
        for antes, dur in gaps:
            print("    BURACO: %.1fs (de %.0fs a %.0fs) [relogio navegador]" % (dur, antes, antes+dur))
    else:
        print("    buracos >4s: nenhum")
