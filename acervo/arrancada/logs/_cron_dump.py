import json, re, datetime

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
agora = max(ts_of(r) for r in recs if ts_of(r))
corte = agora - datetime.timedelta(hours=3)
alvo = [r for r in recs if ts_of(r) and ts_of(r) >= corte and "Macintosh" in ua_of(r)]

def dump(sess):
    rs = [r for r in alvo if r.get("sessao") == sess]
    rs.sort(key=lambda r: r.get("ms_desde_abertura") or 0)
    melhor = max(rs, key=lambda r: len(r.get("linhas") or []))
    seq = list(melhor.get("linhas") or [])
    print("\n" + "#"*74)
    print("SESSAO %s — DUMP COMPLETO (%d linhas no ultimo envio, %d batidas)" % (sess, len(seq), len(rs)))
    ms = sorted(set(int(r.get("ms_desde_abertura") or 0) for r in rs))
    # gaps com fronteira
    for i in range(1, len(ms)):
        if ms[i]-ms[i-1] > 4000:
            print("   >>> BURACO %.1fs: ultima batida %.0fs / volta %.0fs" % (
                (ms[i]-ms[i-1])/1000.0, ms[i-1]/1000.0, ms[i]/1000.0))
    for L in seq:
        m = re.match(r"\+(\d+)ms", L)
        t = int(m.group(1))/1000.0 if m else -1
        # resumo do texto da canvas
        ct = re.search(r'"(\\?\d+\.\d+s\\?\d+ / 402 m[^"]*)"', L)
        extra = ("  [" + ct.group(1)[:26] + "]") if ct else ""
        print("%8.1fs %s%s" % (t, L[:150], extra))

dump("smwkh4hwv9n8pe")
dump("smwkh31lwk600u")
