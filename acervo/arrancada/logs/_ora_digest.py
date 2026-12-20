#!/usr/bin/env python3
import json
from datetime import datetime, timezone, timedelta

ARQ = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
BRT = timezone(timedelta(hours=-3))

def P(t):
    return datetime.fromisoformat(t.replace("Z", "+00:00"))

rows = []
with open(ARQ, errors="replace") as f:
    for ln in f:
        ln = ln.strip()
        if not ln: continue
        try: d = json.loads(ln)
        except Exception: continue
        rows.append(d)

now_srv = P(rows[-1]["_servidor_quando"])
sess = {}
for d in rows:
    sess.setdefault(d.get("sessao"), []).append(d)

def brt(dt):
    return dt.astimezone(BRT).strftime("%H:%M:%S")

out = []
for sid, ev in sess.items():
    ua = ev[0].get("_ua") or ""
    if not ("Macintosh" in ua or "iPhone" in ua): continue
    ev = [e for e in ev if e.get("_servidor_quando")]
    if not ev: continue
    ev.sort(key=lambda e: P(e["_servidor_quando"]))
    t0 = P(ev[0]["_servidor_quando"]); t1 = P(ev[-1]["_servidor_quando"])
    if (now_srv - t1) > timedelta(hours=3): continue
    # gaps in-page (ms_desde_abertura) e no servidor
    beats = [(P(e["_servidor_quando"]), e.get("ms_desde_abertura")) for e in ev if e.get("ms_desde_abertura") is not None]
    gaps = []
    for a, b in zip(beats, beats[1:]):
        gsrv = (b[0]-a[0]).total_seconds()
        gin = (b[1]-a[1])/1000.0 if (a[1] is not None and b[1] is not None) else None
        g = max(gsrv, gin or 0)
        if g > 4: gaps.append((g, b[1]))
    # linhas unicas em ordem
    uniq = []
    seen = set()
    for e in ev:
        for x in (e.get("linhas") or []):
            if x not in seen:
                seen.add(x); uniq.append(x)
    sc = [x for x in uniq if "[scripts]" in x]
    gl = [x for x in uniq if "[globais]" in x]
    bd = [x for x in uniq if "[build]" in x]
    evs = [x for x in uniq if any(k in x for k in ("[pointerdown]","[click]","[tela]","[erro]","[promise]","[fim]","[unload]","[visib]","[audio]"))]
    amb = ev[0].get("ambiente") or {}
    out.append(dict(sid=sid, ua=ua, t0=t0, t1=t1, alive=(now_srv-t1).total_seconds() < 20,
                    n=len(ev), nlin=len(uniq), gaps=gaps, sc=sc, gl=gl, bd=bd, evs=evs,
                    fechou=amb.get("quando"), plat=amb.get("plataforma"), tela=amb.get("tela"),
                    msfim=beats[-1][1] if beats else None))

out.sort(key=lambda x: x["t0"])
print(f"agora servidor={brt(now_srv)} BRT | sessoes dono={len(out)}\n")
for s in out:
    print("### %s" % s["sid"])
    print("  UA: %s" % ("Mac Safari" if "Macintosh" in s["ua"] else "iPhone Safari"), "| plat=", s["plat"], "| tela=", s["tela"])
    print("  abriu(ambiente)=", s["fechou"], " 1a batida=", brt(s["t0"]), " ultima=", brt(s["t1"]), " dur=%.0fs" % (s["t1"]-s["t0"]).total_seconds(), " batidas=%d" % s["n"], "vivo_agora=%s" % s["alive"])
    print("  ms_desde_abertura final=", s["msfim"])
    print("  buracos>4s=%d -> %s" % (len(s["gaps"]), "; ".join("%ds@%.1fs" % (g, (m or 0)/1000) for g, m in s["gaps"])))
    print("  scripts:", (s["sc"][0] if s["sc"] else "SEM LINHA [scripts]"))
    print("  globais:", (s["gl"][0] if s["gl"] else "SEM LINHA [globais]"))
    if s["bd"]: print("  build:", s["bd"][0][:200])
    print("  eventos:", len(s["evs"]))
    for x in s["evs"][-5:]: print("    ", x[:190])
    print()
