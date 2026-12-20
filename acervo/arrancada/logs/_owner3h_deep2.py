import json, datetime as dt
from collections import defaultdict
F='/root/arrancada/logs/acessos-2026-11-17.jsonl'
TARGET=['smwl331qkpxtm0','smwl3aden1c3ik','smwl3b1awgb391','smwl49k6cg6vht','smwl2yo8wqua5f','smwl3afvyyd4dl','smwl49w4tph9d0']
sess=defaultdict(list)
for line in open(F, encoding='utf-8', errors='replace'):
    line=line.strip()
    if not line: continue
    try: d=json.loads(line)
    except: continue
    if d.get('sessao') in TARGET: sess[d['sessao']].append(d)

def off(d):
    return d.get('ms_desde_abertura') or 0

for s in TARGET:
    recs=sess[s]
    if not recs: continue
    recs.sort(key=off)
    a0=recs[0].get('ambiente',{})
    ms=[off(r) for r in recs]
    print("\n"+"#"*72)
    print(f"# {s}  beats={len(recs)}  tipo={sorted(set(r.get('tipo','?') for r in recs))}")
    print("# UA:", a0.get('ua','')[:95])
    print(f"# tela={a0.get('tela')} janela={a0.get('janela')} dpr={a0.get('dpr')} toque={a0.get('toque')} quando={a0.get('quando')}")
    print(f"# ms: primeiro={ms[0]} ultimo={ms[-1]} dur={(ms[-1]-ms[0])/1000:.1f}s  ultimo_servidor={recs[-1].get('_servidor_quando')}")
    gaps=[(i, ms[i-1], ms[i]-ms[i-1]) for i in range(1,len(ms)) if (ms[i]-ms[i-1])>4000]
    print(f"# BURACOS>4s: {len(gaps)}")
    for i,before,g in gaps:
        print(f"   salto {g/1000:.1f}s  entre t={before/1000:.1f}s e t={ms[i]/1000:.1f}s")
    bld=set()
    for r in recs:
        for L in (r.get('linhas') or []):
            if '[build]' in L: bld.add(L.strip())
    print("# [build]:", (list(bld)[0][:60]+"...") if bld else "ausente")
    seen=set(); out=[]
    for r in recs:
        o=off(r)
        for L in (r.get('linhas') or []):
            key=L.split(']')[0]+']'+L.split(']')[-1][:40] if ']' in L else L[:40]
            if key in seen: continue
            if any(k in L for k in ('[init]','[scripts]','[globais]','[tempo]','[build]','[tela]','[pointerdown]','[click]','[touch','[tecla]','[TRAVA]','[erro]','[fim]','[unload]','[visibilidade]','[mensagem]','[wm]')):
                seen.add(key); out.append((o,L))
    print("# TIMELINE:")
    for o,L in out:
        print(f"  +{o}ms {L[:185]}")
