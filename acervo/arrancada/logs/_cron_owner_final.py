import json, re, collections, hashlib, os, datetime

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

def brt(t): return (t - datetime.timedelta(hours=3)).strftime("%H:%M:%S")

def extrair(sess):
    rs = [r for r in alvo if r.get("sessao") == sess]
    rs.sort(key=lambda r: r.get("ms_desde_abertura") or 0)
    # array de linhas mais longo = mais completo
    melhor = max(rs, key=lambda r: len(r.get("linhas") or []))
    linhas = list(melhor.get("linhas") or [])
    # uniao ordenada por ms (recupera linhas que sairam do buffer)
    def ms_de(L):
        m = re.match(r"\+(\d+)ms", L)
        return int(m.group(1)) if m else -1
    uniao = {}
    for r in rs:
        for L in (r.get("linhas") or []):
            uniao.setdefault(ms_de(L), L)
    seq = [uniao[k] for k in sorted(uniao)]
    return rs, seq

def montar_detalhe(sess, titulo):
    rs, seq = extrair(sess)
    r0 = rs[0]; a = r0.get("ambiente") or {}
    ms = sorted(set(int(r["ms_desde_abertura"]) for r in rs if isinstance(r.get("ms_desde_abertura"), (int, float))))
    serv = sorted(set(ts_of(r) for r in rs if ts_of(r)))
    print("\n" + "#"*78)
    print("SESSAO %s  (%s)" % (sess, titulo))
    print("UA: %s" % ua_of(r0))
    print("tela=%s janela=%s dpr=%s toque=%s | quando_cliente=%s" % (
        a.get("tela"), a.get("janela"), a.get("dpr"), a.get("toque"), a.get("quando")))
    print("1a batida: %s BRT (+%dms) | ultima: %s BRT (+%dms) | duracao %.0fs | batidas=%d" % (
        brt(serv[0]), ms[0], brt(serv[-1]), ms[-1], (ms[-1]-ms[0])/1000.0, len(ms)))
    gaps = [(ms[i-1], ms[i]-ms[i-1]) for i in range(1, len(ms)) if ms[i]-ms[i-1] > 4000]
    if gaps:
        for antes, dur in gaps:
            print("  BURACO %.1fs  do seg %.0f ao seg %.0f (relogio da pagina)  | BRT %s" % (
                dur/1000.0, antes/1000.0, (antes+dur)/1000.0, brt(serv[0] + datetime.timedelta(milliseconds=antes))))
    else:
        print("  buracos >4s: nenhum")
    for tag in ("[scripts]", "[globais]"):
        for L in seq:
            if tag in L:
                print("  " + L[:220]); break
        else:
            print("  %s AUSENTE" % tag)
    ev = [L for L in seq if "[pointerdown]" in L or "[touchend]" in L or "[click]" in L or "[tela]" in L or "[toque]" in L or "[clique]" in L]
    print("  ultimos 5 eventos:")
    for L in ev[-5:]:
        print("     " + L[:185])
    print("  total linhas=%d | eventos=%d" % (len(seq), len(ev)))
    # build
    b = [L for L in seq if "[build]" in L]
    if b:
        j = b[0].split("[build]", 1)[1].strip()
        d = json.loads(j)
        atual = json.load(open("/root/arrancada/versoes.json"))
        print("  BUILD reportado: gerado=%s | arquivos=%d" % (d.get("gerado"), len(d.get("arquivos", {}))))
        print("  BUILD atual    : gerado=%s | arquivos=%d" % (atual.get("gerado"), len(atual.get("arquivos", {}))))
        print("  identico ao versoes.json atual? %s" % (d.get("arquivos") == atual.get("arquivos") and d.get("gerado") == atual.get("gerado")))
        dif = {k: (v, atual.get("arquivos", {}).get(k)) for k, v in d.get("arquivos", {}).items() if atual.get("arquivos", {}).get(k) != v}
        print("  diferencas:", dif if dif else "nenhuma")
    else:
        print("  BUILD: AUSENTE")
    return rs, seq

for s, t in [("smwkh31lwk600u", "Mac 393x852 - sessao curta"),
             ("smwkh4hwv9n8pe", "Mac 393x852 - sessao longa"),
             ("smwkieeefjcc1m", "ultima sessao iPhone/mac da janela")]:
    montar_detalhe(s, t)
