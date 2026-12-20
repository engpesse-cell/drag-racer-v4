import json, sys, datetime

PATH="/root/arrancada/logs/acessos-2026-11-17.jsonl"
now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)
print("AGORA(UTC):", now.isoformat(), " CORTE:", cut.isoformat())

rows=[]
with open(PATH) as f:
    for ln in f:
        ln=ln.strip()
        if not ln: continue
        try: d=json.loads(ln)
        except Exception: continue
        rows.append(d)

print("total linhas:", len(rows))

def ts(d):
    s=d.get("_servidor_quando")
    if not s: return None
    return datetime.datetime.fromisoformat(s)

# discover UAs
from collections import Counter
c=Counter()
for d in rows:
    ua = (d.get("ambiente") or {}).get("ua") or d.get("_ua") or ""
    key = "MAC" if "Macintosh" in ua else ("IPHONE" if "iPhone" in ua else ("OTHER:"+ua[:40]))
    c[key]+=1
print("\n== UAs (contagem) ==")
for k,v in c.most_common(20): print(f"{v:6d}  {k}")

# owner sessions in window
own={}
for d in rows:
    t=ts(d)
    if not t or t<cut: continue
    ua = (d.get("ambiente") or {}).get("ua") or d.get("_ua") or ""
    if "Macintosh" in ua or "iPhone" in ua:
        own.setdefault(d.get("sessao"), []).append(d)

print("\n== SESSOES DONO ULTIMAS 3H:", len(own), "==")
for sid, evs in own.items():
    evs.sort(key=lambda x: x.get("ms_desde_abertura",0))
    amb = {}
    for e in evs:
        if e.get("ambiente"): amb=e["ambiente"]; break
    print("\n----- sessao", sid, "batidas:", len(evs))
    print("  UA:", (amb.get("ua") or "")[:110])
    print("  tela:", amb.get("tela"), "janela:", amb.get("janela"), "plataforma:", amb.get("plataforma"), "toque:", amb.get("toque"))
    # timeline of ms_desde_abertura -> servidor time
    first=evs[0]; last=evs[-1]
    print("  1a batida serv:", first.get("_servidor_quando"), "ms_desde_abertura:", first.get("ms_desde_abertura"), "motivo:", first.get("motivo"), "enviados:", first.get("enviados"))
    print("  ult batida serv:", last.get("_servidor_quando"), "ms_desde_abertura:", last.get("ms_desde_abertura"), "motivo:", last.get("motivo"), "enviados:", last.get("enviados"))
    # buracos > 4s based on server time
    prev=None; prev_ev=None
    gaps=[]
    for e in evs:
        t=ts(e)
        if prev:
            dt=(t-prev).total_seconds()
            if dt>4: gaps.append((dt, prev_ev, e))
        prev=t; prev_ev=e
    print("  duracao(servidor excl.):", round((ts(last)-ts(first)).total_seconds(),1), "s | ms_abertura span:", round((last.get("ms_desde_abertura",0)-first.get("ms_desde_abertura",0))/1000,1),"s")
    print("  buracos>4s:", len(gaps))
    for g in gaps[:12]:
        print(f"    +{g[0]:.1f}s  entre ms={g[1].get('ms_desde_abertura')} e ms={g[2].get('ms_desde_abertura')}  ({g[1].get('_servidor_quando')} -> {g[2].get('_servidor_quando')})")
    # scripts and globais
    seen_scripts=set(); seen_glob=set()
    for e in evs:
        for L in e.get("linhas") or []:
            if "[scripts]" in L and L not in seen_scripts:
                seen_scripts.add(L)
            if "[globais]" in L and L not in seen_glob:
                seen_glob.add(L)
    print("  SCRIPTS:")
    for s in sorted(seen_scripts): print("    ", s)
    print("  GLOBAIS:")
    for s in sorted(seen_glob): print("    ", s)
    # builds reported
    builds=set()
    for e in evs:
        for L in e.get("linhas") or []:
            if "[build]" in L: builds.add(L)
    print("  BUILDS reportados:", len(builds))
    for b in sorted(builds): print("    ", b[:300])
    # last 5 events (non-batida linhas) - gather all lines with markers
    print("  ULTIMOS EVENTOS:")
    evs_lines=[]
    for e in evs:
        for L in e.get("linhas") or []:
            if any(k in L for k in ["[evento]","[clique]","[toque]","[tela]","[erro]","[som]","[jogo]","[hub]","[carrega]","[hud]"]):
                evs_lines.append((e.get("ms_desde_abertura"), L))
    for ms,L in evs_lines[-8:]:
        print(f"    ms={ms}  {L[:220]}")
