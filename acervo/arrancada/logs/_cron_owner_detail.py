import json, datetime, collections, hashlib, os, glob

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

own = [r for r in recs if ("Macintosh" in ua_of(r) or "iPhone" in ua_of(r)) and ts_of(r)
       and ts_of(r) >= corte]
own.sort(key=lambda r: ts_of(r))

# agrupar por sessao preservando ordem
grupos = collections.OrderedDict()
for r in own:
    grupos.setdefault(r.get("sessao"), []).append(r)

def brt(t):
    return (t - datetime.timedelta(hours=3)).strftime("%H:%M:%S")

print("AGORA srv UTC=%s | BRT=%s" % (agora.strftime("%H:%M:%S"), brt(agora)))
print("corte 3h UTC=%s | BRT=%s" % (corte.strftime("%H:%M:%S"), brt(corte)))
print("sessoes dono na janela:", len(grupos))

for s, rs in grupos.items():
    t0, t1 = ts_of(rs[0]), ts_of(rs[-1])
    mss = [x.get("ms_desde_abertura") for x in rs if isinstance(x.get("ms_desde_abertura"), (int, float))]
    print("\n" + "="*70)
    print("SESSAO %s | n=%d | %s -> %s BRT | dur_batidas=%.0fs | msspan=%.0fs" % (
        s, len(rs), brt(t0), brt(t1), (t1-t0).total_seconds(),
        (max(mss)-min(mss))/1000 if mss else -1))
    a = rs[0].get("ambiente") or {}
    print("ua=%s | tela=%s | url=%s | quando_cliente=%s" % (
        ("iPhone" if "iPhone" in ua_of(rs[0]) else "Mac"), a.get("tela"), a.get("url"), a.get("quando")))
    # buracos
    gaps = []
    for i in range(1, len(rs)):
        d = (ts_of(rs[i]) - ts_of(rs[i-1])).total_seconds()
        if d > 4:
            gaps.append((i, brt(ts_of(rs[i-1])), round(d,1), rs[i].get("ms_desde_abertura")))
    print("BURACOS>4s:", gaps if gaps else "nenhum")
    # linhas: uniao ordenada
    vistos, ordem = set(), []
    for r in rs:
        for L in (r.get("linhas") or []):
            k = L.strip()
            if k not in vistos:
                vistos.add(k); ordem.append(k)
    scr = [L for L in ordem if "[scripts]" in L]
    glob_ = [L for L in ordem if "[globais]" in L]
    bld = [L for L in ordem if "[build]" in L]
    print("scripts:", scr[0][:200] if scr else "AUSENTE")
    print("globais:", glob_[0][:160] if glob_ else "AUSENTE")
    print("build linha:", (bld[0][:120] if bld else "AUSENTE"))
    print("total linhas distintas:", len(ordem), "| linhas no 1o batida:", len(rs[0].get("linhas") or []),
          "| no ultimo:", len(rs[-1].get("linhas") or []))
    print("-- primeiras 12 linhas distintas:")
    for L in ordem[:12]:
        print("   ", L[:170])
    print("-- ultimas 12 linhas distintas:")
    for L in ordem[-12:]:
        print("   ", L[:170])
