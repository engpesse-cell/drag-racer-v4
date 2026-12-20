#!/usr/bin/env python3
import json, glob
from datetime import datetime, timezone, timedelta

agora = datetime.now(timezone.utc)
corte = agora - timedelta(hours=3)

def p(t):
    if not t: return None
    try: return datetime.fromisoformat(t.replace("Z","+00:00"))
    except Exception: return None

def is_dono(ua):
    return ("Macintosh" in ua) or ("iPhone" in ua)

recs=[]
for arq in sorted(glob.glob("/root/arrancada/logs/acessos-*.jsonl")):
    with open(arq, encoding="utf-8", errors="replace") as f:
        for ln in f:
            ln=ln.strip()
            if not ln: continue
            try: d=json.loads(ln)
            except Exception: continue
            amb=d.get("ambiente") or {}
            t=p(amb.get("quando")) or p(d.get("_servidor_quando"))
            if t is None: continue
            d["_t"]=t
            recs.append((arq,d))

print("AGORA_UTC =", agora.isoformat())
print("CORTE_UTC =", corte.isoformat(), "(= agora-3h)")
print()

jan=[d for _,d in recs if d["_t"]>=corte]
print("batidas na janela (todos UA) =", len(jan))

por={}
for d in jan:
    ua=(d.get("ambiente") or {}).get("ua") or d.get("_ua") or ""
    if not is_dono(ua): continue
    por.setdefault(d["sessao"],[]).append(d)

print("sessoes do dono na janela =", len(por))
print()

MK=("[pointerdown]","[pointerup]","[tela]","[clique]","[toque]","[tap]","[input]","[erro]","[error]","[unhandled]")

for sid,ev in sorted(por.items(), key=lambda kv: kv[1][0]["_t"]):
    ev.sort(key=lambda x:x["_t"])
    a0,b0=ev[0]["_t"],ev[-1]["_t"]
    ua=(ev[0].get("ambiente") or {}).get("ua") or ev[0].get("_ua")
    amb=ev[0].get("ambiente") or {}
    dur=(b0-a0).total_seconds()
    ult=sorted(recs,key=lambda x:x[1]["_t"])
    vivo = (agora-b0).total_seconds()

    print("="*80)
    print("SESSAO", sid, "|", "MAC" if "Macintosh" in ua else "IPHONE")
    print("UA:", ua)
    print("url=%s plataforma=%s tela=%s toque=%s" % (amb.get("url"),amb.get("plataforma"),amb.get("tela"),amb.get("toque")))
    print("batidas=%d  primeira=%s  ultima=%s" % (len(ev), a0.astimezone(timezone(timedelta(hours=-3))).strftime("%H:%M:%S BRT"), b0.astimezone(timezone(timedelta(hours=-3))).strftime("%H:%M:%S BRT")))
    print("duracao=%.0fs  (ultima batida %.0fs atras)" % (dur, vivo))
    morta = vivo>6
    print("estado:", "PARADA (aba morreu)" if morta else "AINDA VIVA (batendo)")

    buracos=[(a,b) for a,b in zip(ev,ev[1:]) if (b["_t"]-a["_t"]).total_seconds()>4]
    if not buracos:
        print("buracos>4s: nenhum")
    else:
        for a,b in buracos:
            g=(b["_t"]-a["_t"]).total_seconds()
            print("buraco %.0fs: parou em +%.0fs, voltou em +%.0fs (%s)" % (g,(a["_t"]-a0).total_seconds(),(b["_t"]-a0).total_seconds(), a["_t"].astimezone(timezone(timedelta(hours=-3))).strftime("%H:%M:%S BRT")))

    # scripts / globais / build
    scripts=[]; globais=[]; builds=[]; tempos=[]
    for d in ev:
        for x in (d.get("linhas") or []):
            if "[scripts]" in x and x not in scripts: scripts.append(x)
            if "[globais]" in x and x not in globais: globais.append(x)
            if "[build]" in x and x not in builds: builds.append(x)
            if "[tempo]" in x and x not in tempos: tempos.append(x)
    print("-- SCRIPTS --")
    for x in scripts: print("  ", x[:300])
    print("-- GLOBAIS --")
    for x in globais: print("  ", x[:300])
    print("-- BUILD --")
    for x in builds: print("  ", x[:500])
    print("-- TEMPO --")
    for x in tempos[:4]: print("  ", x[:200])

    # eventos
    evs=[]
    for d in ev:
        for x in (d.get("linhas") or []):
            if any(k in x for k in MK): evs.append(((d["_t"]-a0).total_seconds(), x))
    print("-- %d eventos tela/clique; ULTIMOS 5 --" % len(evs))
    for s,x in evs[-5:]:
        print("   +%.0fs %s" % (s, x[:240]))
    if not evs:
        print("   (nenhum evento de clique/tela registrado)")

    # linhas na ultima batida
    print("-- ultima batida: linhas --")
    for x in (ev[-1].get("linhas") or [])[-8:]:
        print("   ", x[:240])
    print()
