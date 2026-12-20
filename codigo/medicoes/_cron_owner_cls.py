import json, datetime as dt, re, sys
from collections import defaultdict, OrderedDict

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

linhas=[]
for s, rs in sess.items():
    rs.sort(key=lambda r: ts(r) or dt.datetime.now(dt.timezone.utc))
    ua = rs[0].get("_ua") or ""
    if not ("Macintosh" in ua or "iPhone" in ua): continue
    t0,t1 = ts(rs[0]), ts(rs[-1])
    if t1 is None or t1 < CORTE: continue
    amb = rs[0].get("ambiente") or {}
    linhas.append((t0,t1,s,ua,amb,rs))

linhas.sort()
for t0,t1,s,ua,amb,rs in linhas:
    dev = "iPhone" if "iPhone" in ua else "Mac"
    print("-"*110)
    print(f"{s} | {dev} | {t0.strftime('%H:%M:%S')}-{t1.strftime('%H:%M:%S')} UTC | dur={(t1-t0).total_seconds():.1f}s | n={len(rs)}")
    print(f"   amb: plataforma={amb.get('plataforma')!r} tela={amb.get('tela')} dpr={amb.get('dpr')} toque={amb.get('toque')} idioma={amb.get('idioma')} memoria={amb.get('memoria')} mem_ua={amb.get('memoria')!r}")
    print(f"   tela_ini={rs[0].get('tipo')} url={amb.get('url')}")
