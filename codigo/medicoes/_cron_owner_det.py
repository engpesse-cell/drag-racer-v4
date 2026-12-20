import json, datetime as dt, re, sys
from collections import defaultdict

P = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
recs=[]
with open(P, encoding="utf-8", errors="replace") as f:
    for line in f:
        line=line.strip()
        if line:
            try: recs.append(json.loads(line))
            except Exception: pass

def ts(r):
    try: return dt.datetime.fromisoformat((r.get("_servidor_quando") or "").replace("Z","+00:00"))
    except Exception: return None

sess=defaultdict(list)
for r in recs: sess[r.get("sessao")].append(r)

CORTE = dt.datetime(2026,11,17,14,10,0,tzinfo=dt.timezone.utc)
alvo = sys.argv[1:] if len(sys.argv)>1 else None

def linha_min(rs):
    rs.sort(key=lambda r: ts(r) or dt.datetime.now(dt.timezone.utc))
    return rs

for s, rs in sess.items():
    rs = linha_min(rs)
    ua = rs[0].get("_ua") or ""
    if not ("Macintosh" in ua or "iPhone" in ua): continue
    t0,t1 = ts(rs[0]), ts(rs[-1])
    if t1 is None or t1 < CORTE: continue
    if alvo and s not in alvo: continue
    amb = rs[0].get("ambiente") or {}
    print("="*100)
    print(f"SESSAO {s}  {t0.strftime('%H:%M:%S')} -> {t1.strftime('%H:%M:%S')} UTC  dur={(t1-t0).total_seconds():.1f}s  registros={len(rs)}")
    print(f"  tipo_ini={rs[0].get('tipo')}  ip={rs[0].get('_ip')}  ref={rs[0].get('_referer')}")
    print(f"  plataforma={amb.get('plataforma')!r} tela={amb.get('tela')} janela={amb.get('janela')} dpr={amb.get('dpr')} toque={amb.get('toque')} idioma={amb.get('idioma')} memoria={amb.get('memoria')} url={amb.get('url')}")
    print(f"  UA={ua}")
    # batidas / buracos
    bat = [(ts(r), r.get("ms_desde_abertura"), r.get("motivo")) for r in rs]
    gaps=[]
    for i in range(1,len(bat)):
        d=(bat[i][0]-bat[i-1][0]).total_seconds()
        if d>4: gaps.append((bat[i-1][0].strftime('%H:%M:%S'), bat[i][0].strftime('%H:%M:%S'), d, bat[i-1][1], bat[i][1]))
    print(f"  primeiro ms_desde_abertura={bat[0][1]}  ultimo={bat[-1][1]}")
    print(f"  BURACOS>4s: {len(gaps)}")
    for g in gaps[:20]:
        print(f"     {g[0]} -> {g[1]}  {g[2]:.1f}s  (ms {g[3]} -> {g[4]})")
    # linhas
    todas=[]
    for r in rs:
        for l in r.get("linhas") or []:
            todas.append(l)
    scr=[l for l in todas if "[scripts]" in l]
    glo=[l for l in todas if "[globais]" in l]
    bld=[l for l in todas if "[build]" in l]
    print(f"  LINHAS totais={len(todas)}")
    for l in scr: print("   SCRIPTS:", l[:600])
    for l in glo: print("   GLOBAIS:", l[:600])
    for l in bld[:2]: print("   BUILD:", l[:700])
    # eventos: cliques/toques/telas
    ev=[]
    for l in todas:
        m=re.match(r"\+(\d+)ms \[(\w+)\]", l)
        if not m: continue
        k=m.group(2)
        if k in ("pointerdown","touchend","click","tela","error","erro","unhandled","promise","pointerup"):
            ev.append(l)
    print(f"  EVENTOS capturados={len(ev)}  - ultimos 5:")
    for l in ev[-5:]:
        print("   ", l[:400])
    print("  ULTIMAS 6 LINHAS (quaisquer):")
    for l in todas[-6:]:
        print("   ", l[:400])
