#!/usr/bin/env python3
import json, sys
from datetime import datetime, timezone, timedelta

ARQ = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
agora = datetime.now(timezone.utc)
corte = agora - timedelta(hours=3)

def p(t):
    return datetime.fromisoformat(t.replace("Z", "+00:00"))

linhas = []
with open(ARQ, "r", encoding="utf-8", errors="replace") as f:
    for ln in f:
        ln = ln.strip()
        if not ln:
            continue
        try:
            d = json.loads(ln)
        except Exception:
            continue
        q = d.get("ambiente", {}).get("quando")
        if not q:
            continue
        try:
            t = p(q)
        except Exception:
            continue
        if t < corte:
            continue
        ua = d.get("ambiente", {}).get("ua", "") or ""
        d["_t"] = t
        linhas.append(d)

print(f"AGORA(UTC)={agora.isoformat()}  CORTE={corte.isoformat()}")
print(f"batidas na janela total={len(linhas)}")

por_sessao = {}
for d in linhas:
    por_sessao.setdefault(d.get("sessao", "?"), []).append(d)

def is_dono(ua):
    return ("Macintosh" in ua) or ("iPhone" in ua)

for sid, ev in sorted(por_sessao.items(), key=lambda kv: kv[1][0]["_t"]):
    ev.sort(key=lambda x: x["_t"])
    ua = ev[0].get("ambiente", {}).get("ua", "")
    if not is_dono(ua):
        continue
    print("=" * 78)
    print(f"SESSAO {sid}")
    print(f"UA: {ua}")
    print(f"plataforma={ev[0]['ambiente'].get('plataforma')} tela={ev[0]['ambiente'].get('tela')} url={ev[0]['ambiente'].get('url')}")
    print(f"batidas={len(ev)}")
    print(f"primeira={ev[0]['_t'].isoformat()}  ultima={ev[-1]['_t'].isoformat()}")
    dur = (ev[-1]["_t"] - ev[0]["_t"]).total_seconds()
    print(f"duracao={dur:.0f}s")
    # buracos > 4s
    buracos = []
    for a, b in zip(ev, ev[1:]):
        gap = (b["_t"] - a["_t"]).total_seconds()
        if gap > 4:
            buracos.append((a["_t"], b["_t"], gap))
    print(f"buracos>4s={len(buracos)}")
    for a, b, g in buracos:
        print(f"   GAP {g:.0f}s de {a.isoformat()} ate {b.isoformat()} (segundo +{(a['_t']-ev[0]['_t']).total_seconds():.0f} -> +{(b['_t']-ev[0]['_t']).total_seconds():.0f})")
    # scripts e globais da primeira batida que tenha
    for d in ev:
        ls = d.get("linhas") or []
        sc = [x for x in ls if "[scripts]" in x]
        gl = [x for x in ls if "[globais]" in x]
        bd = [x for x in ls if "[build]" in x]
        if sc or gl or bd:
            print("--- PRIMEIRA CARGA (ms_desde_abertura=%s) ---" % d.get("ms_desde_abertura"))
            for x in bd: print("  ", x[:400])
            for x in sc: print("  ", x[:400])
            for x in gl: print("  ", x[:400])
            break
    # ultimos eventos
    print("--- ULTIMAS 5 BATIDAS ---")
    for d in ev[-5:]:
        ls = d.get("linhas") or []
        print(f"  [ms={d.get('ms_desde_abertura')} enviados={d.get('enviados')} tipo={d.get('tipo')}]")
        for x in ls[-6:]:
            print("     ", x[:220])
    # eventos de clique unicos
    evs = []
    for d in ev:
        for x in (d.get("linhas") or []):
            if any(k in x for k in ("[pointerdown]", "[tela]", "[clique]", "[toque]", "[pointerup]")):
                evs.append((d["_t"], x))
    print(f"--- EVENTOS TELA/CLIQUE ({len(evs)}) ultimos 5 ---")
    for t, x in evs[-5:]:
        print(f"   {t.isoformat()} (seg +{(t-ev[0]['_t']).total_seconds():.0f}) {x[:200]}")
