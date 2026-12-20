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
alvo = [r for r in recs if ts_of(r) and ts_of(r) >= corte]

print("### AMBIENTE por UA (janela 3h) ###")
vistos = {}
for r in alvo:
    k = ("MacDesktop" if "Macintosh" in ua_of(r) else "iPhoneUA") if ("Macintosh" in ua_of(r) or "iPhone" in ua_of(r)) else "outro"
    a = r.get("ambiente") or {}
    vistos.setdefault((k, a.get("tela"), a.get("dpr"), a.get("toque"), a.get("janela")), 0)
    vistos[(k, a.get("tela"), a.get("dpr"), a.get("toque"), a.get("janela"))] += 1
for k, v in sorted(vistos.items(), key=lambda x: -x[1]):
    print("  ", v, k)

def sessao(sess):
    rs = [r for r in alvo if r.get("sessao") == sess]
    rs.sort(key=lambda r: r.get("ms_desde_abertura") or 0)
    return rs

def seq_linhas(rs):
    melhor = max(rs, key=lambda r: len(r.get("linhas") or []))
    cand = list(melhor.get("linhas") or [])
    def ms_de(L):
        m = re.match(r"\+(\d+)ms", L)
        return int(m.group(1)) if m else -1
    base = set(cand)
    extras = []
    for r in rs:
        for L in (r.get("linhas") or []):
            if L not in base:
                extras.append(L); base.add(L)
    todos = cand + extras
    return sorted(todos, key=ms_de)

macs = [s for s in dict.fromkeys(r.get("sessao") for r in alvo)
        if any("Macintosh" in ua_of(x) for x in sessao(s))]
ips = [s for s in dict.fromkeys(r.get("sessao") for r in alvo)
       if any("iPhone" in ua_of(x) for x in sessao(s))]
print("\n### sessoes Mac-UA (dono, Safari desktop-UA):", len(macs), macs)
print("### sessoes iPhone-UA:", len(ips))

def brt(t): return (t - datetime.timedelta(hours=3)).strftime("%H:%M:%S")

for sess in macs:
    rs = sessao(sess)
    r0 = rs[0]; a = r0.get("ambiente") or {}
    ms = sorted(set(int(r["ms_desde_abertura"]) for r in rs if isinstance(r.get("ms_desde_abertura"), (int, float))))
    serv = sorted(set(ts_of(r) for r in rs if ts_of(r)))
    print("\n" + "="*74)
    print("SESSAO %s | %s -> %s BRT | dur=%.0fs | batidas=%d" % (
        sess, brt(serv[0]), brt(serv[-1]), (ms[-1]-ms[0])/1000.0, len(ms)))
    print("  tela=%s janela=%s dpr=%s toque=%s mem=%s | cliente=%s" % (
        a.get("tela"), a.get("janela"), a.get("dpr"), a.get("toque"), a.get("memoria"), a.get("quando")))
    gaps = [(ms[i-1], ms[i]-ms[i-1]) for i in range(1, len(ms)) if ms[i]-ms[i-1] > 4000]
    print("  BURACOS>4s:", ["%.0fs no seg %.0f" % (d/1000.0, p/1000.0) for p, d in gaps] or "nenhum")
    seq = seq_linhas(rs)
    for tag in ("[scripts]", "[globais]", "[build]"):
        hit = [L for L in seq if tag in L]
        print("  %s -> %s" % (tag, (hit[0][:210] if tag != "[build]" else hit[0][:95]) if hit else "AUSENTE"))
    ev = [L for L in seq if re.search(r"\[(pointerdown|touchend|click|toque|clique|tela)\]", L)]
    print("  ULTIMOS 5 EVENTOS:")
    for L in ev[-5:]:
        print("     " + L[:180])
    print("  (%d eventos, %d linhas)" % (len(ev), len(seq)))
