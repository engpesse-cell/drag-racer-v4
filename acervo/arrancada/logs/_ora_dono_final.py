#!/usr/bin/env python3
# Relatorio dono: usa _servidor_quando (hora do batimento no servidor) e ambiente.quando (abertura)
import json, re
from datetime import datetime, timezone, timedelta

ARQ = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
agora = datetime.now(timezone.utc)
corte = agora - timedelta(hours=3)

def P(t):
    if not t: return None
    try: return datetime.fromisoformat(t.replace("Z","+00:00"))
    except Exception: return None

dados = []
with open(ARQ, encoding="utf-8", errors="replace") as f:
    for ln in f:
        ln = ln.strip()
        if not ln: continue
        try: d = json.loads(ln)
        except Exception: continue
        amb = d.get("ambiente") or {}
        ua = d.get("_ua") or amb.get("ua") or ""
        d["_ua"] = ua
        d["_t"] = P(d.get("_servidor_quando")) or P(amb.get("quando"))
        if not d["_t"]: continue
        if d["_t"] < corte: continue
        dados.append(d)

print(f"AGORA={agora.astimezone().isoformat()}  janela={corte.astimezone().isoformat()} -> agora (3h)")
print(f"linhas na janela: {len(dados)}")

sessoes = {}
for d in dados:
    sessoes.setdefault(d.get("sessao"), []).append(d)

def dono(ua):
    return ("Macintosh" in ua) or ("iPhone" in ua)

res = []
for sid, ev in sessoes.items():
    ev.sort(key=lambda x: x["_t"])
    ua = ev[0]["_ua"]
    if not dono(ua): continue
    res.append((ev[0]["_t"], sid, ev))

print(f"sessoes do dono: {len(res)}\n")
for abertura, sid, ev in sorted(res, key=lambda x: x[0]):
    print("="*80)
    amb = ev[0].get("ambiente") or {}
    print(f"SESSAO {sid}")
    print(f"  UA: {ev[0]['_ua'][:80]}")
    print(f"  plat={amb.get('plataforma')} tela={amb.get('tela')} dpr={amb.get('dpr')} ip={ev[0].get('_ip')} ref={ev[0].get('_referer')}")
    print(f"  abertura(ambiente.quando)={amb.get('quando')}")
    print(f"  1a batida servidor={ev[0]['_t'].isoformat()}  ultima={ev[-1]['_t'].isoformat()}")
    dur = (ev[-1]["_t"] - ev[0]["_t"]).total_seconds()
    print(f"  batidas={len(ev)}  duracao={(ev[-1]['_t']-ev[0]['_t']).total_seconds():.0f}s  (ms_desde_abertura final={ev[-1].get('ms_desde_abertura')})")
    gaps = []
    for a,b in zip(ev, ev[1:]):
        g = (b["_t"]-a["_t"]).total_seconds()
        if g > 4: gaps.append((a,b,g))
    print(f"  buracos>4s={len(gaps)}")
    for a,b,g in gaps[:12]:
        print(f"    GAP {g:.0f}s  {a['_t'].isoformat()} -> {b['_t'].isoformat()}  (ms_abertura {a.get('ms_desde_abertura')} -> {b.get('ms_desde_abertura')})")
    # carga inicial
    for d in ev:
        ls = d.get("linhas") or []
        sc=[x for x in ls if "[scripts]" in x]; gl=[x for x in ls if "[globais]" in x]; bd=[x for x in ls if "[build]" in x]
        if sc or gl:
            print("  --- CARGA INICIAL ---")
            for x in bd: print("    BUILD:", x[:330])
            for x in sc: print("   ", x[:200])
            for x in gl: print("   ", x[:200])
            break
    # linhas unicas de todas as batidas (dedup)
    todas = []
    for d in ev:
        for x in (d.get("linhas") or []):
            if not todas or todas[-1] != x: todas.append(x)
    crit = ("[pointerdown]","[click]","[tela]","[erro]","[promise]","[falha]","[fim]","[unload]","[visib]","[audio]","[som]")
    evs = [x for x in todas if any(k in x for k in crit)]
    print(f"  --- EVENTOS RELEVANTES ({len(evs)}) ULTIMOS 8 ---")
    for x in evs[-8:]: print("   ", x[:230])
    print(f"  --- ULTIMAS LINHAS DA ULTIMA BATIDA ---")
    for x in (ev[-1].get("linhas") or [])[-6:]: print("   ", x[:230])
