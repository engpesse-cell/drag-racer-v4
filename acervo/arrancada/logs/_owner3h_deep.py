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
    s=d.get('sessao')
    if s in TARGET: sess[s].append(d)

for s in TARGET:
    recs=sess[s]
    if not recs: continue
    recs.sort(key=lambda d: d['ambiente'].get('ms_desde_abertura') or 0)
    print("\n"+"#"*70)
    print(f"# {s}  recs={len(recs)}")
    ua=recs[0]['ambiente'].get('ua','')
    print("# UA:", ua)
    a0=recs[0]['ambiente']; print("# tela:",a0.get('tela'),"janela:",a0.get('janela'),"dpr:",a0.get('dpr'),"toque:",a0.get('toque'),"mem:",a0.get('memoria'))
    # gaps by ms_desde_abertura
    ms=[(r['ambiente'].get('ms_desde_abertura') or 0) for r in recs]
    print(f"# ms: primeiro={ms[0]} ultimo={ms[-1]} dur={(ms[-1]-ms[0])/1000:.0f}s")
    gaps=[(i, ms[i-1]/1000, (ms[i]-ms[i-1])/1000) for i in range(1,len(ms)) if (ms[i]-ms[i-1])>4000]
    print("# BURACOS>4s (por ms_desde_abertura):")
    for i,before,g in gaps:
        print(f"   salto de {g:.1f}s apos t={before:.1f}s  (rec idx {i-1}->{i})")
    # distinct build lines
    blds=set()
    for r in recs:
        for L in (r.get('linhas') or []):
            if '[build]' in L: blds.add(L.strip())
    print("# [build] distintos:", len(blds))
    for b in list(blds)[:3]: print("   ", b[:120])
    # all special lines timeline (dedup consecutive per offset)
    print("# LINHA DO TEMPO (nao-batida):")
    seen=set(); out=[]
    for r in recs:
        off=r['ambiente'].get('ms_desde_abertura') or 0
        for L in (r.get('linhas') or []):
            if '[scripts]' in L or '[globais]' in L or '[build]' in L or '[tempo]' in L: 
                if L not in seen: out.append((off,L)); seen.add(L)
            elif any(k in L for k in ('[tela]','[pointerdown]','[click]','[touch','[tecla]','[TRAVA]','[erro]','[fim]','[unload]','[visibilidade]','[init]','[login]','[audio]','[3d]','[canvas]')):
                out.append((off,L))
    prev=None
    for off,L in out:
        if L==prev: continue
        prev=L
        print(f"  +{off}ms {L[:170]}")
