#!/usr/bin/env python3
import json, glob, collections
from datetime import datetime, timezone, timedelta

BRT = timezone(timedelta(hours=-3))
agora = datetime.now(timezone.utc)
corte = agora - timedelta(hours=3)

def p(t):
    if not t: return None
    try: return datetime.fromisoformat(t.replace('Z','+00:00'))
    except Exception: return None

recs=[]
for arq in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(arq, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: recs.append(json.loads(ln))
        except Exception: pass

por=collections.defaultdict(list)
for d in recs:
    ua=(d.get('ambiente') or {}).get('ua') or d.get('_ua') or ''
    if 'Macintosh' not in ua and 'iPhone' not in ua: continue
    por[d.get('sessao')].append(d)

out=[]
for sid,ev in por.items():
    qs=[p((d.get('ambiente') or {}).get('quando')) for d in ev]
    qs=[q for q in qs if q]
    if not qs: continue
    start=min(qs)
    ms=[d['ms_desde_abertura'] for d in ev if isinstance(d.get('ms_desde_abertura'),int)]
    if not ms: continue
    fim=start+timedelta(milliseconds=max(ms))
    if fim<corte: continue
    out.append((start,fim,sid,ev))
out.sort()

for start,fim,sid,ev in out:
    amb=ev[0].get('ambiente') or {}
    ua=amb.get('ua')
    bat={}
    for d in ev:
        m=d.get('ms_desde_abertura')
        if isinstance(m,int): bat[m]=d
    ks=sorted(bat)
    gaps=[(a,b,(b-a)/1000) for a,b in zip(ks,ks[1:]) if b-a>4000]
    # eventos dedup por ms+texto
    evs=[]; seen=set()
    for m in ks:
        for x in (bat[m].get('linhas') or []):
            i=x.find('[')
            if i<0: continue
            j=x.find(']',i)
            tag=x[i:j+1]
            if tag not in ('[pointerdown]','[pointerup]','[tela]','[click]','[touchend]','[toque]','[promise]','[erro]','[TRAVA]','[3d]','[preview]'): continue
            k=(tag,x.split(']',1)[1][:60].strip())
            if k in seen: continue
            seen.add(k); evs.append((m,x))
    sc=[x for m in ks for x in (bat[m].get('linhas') or []) if '[scripts]' in x]
    gl=[x for m in ks for x in (bat[m].get('linhas') or []) if '[globais]' in x]
    bd=[x for m in ks for x in (bat[m].get('linhas') or []) if '[build]' in x]
    gerado=None
    if bd:
        try: gerado=json.loads(bd[0].split('[build]',1)[1].strip()).get('gerado')
        except Exception: gerado='(ilegivel)'
    # resumo de gaps
    if not gaps: gs='nenhum'
    else:
        vals=collections.Counter(round(g[2]) for g in gaps)
        top=', '.join(f'{v}x{vv}s' for vv,v in vals.most_common(4))
        maior=max(gaps,key=lambda g:g[2])
        gs=f'{len(gaps)} buracos>4s (maior {maior[2]:.0f}s em +{maior[0]/1000:.0f}s; padrao {top})'
    print(f"### {sid} | {'MAC' if 'Macintosh' in ua else 'IPHONE'} | {amb.get('plataforma')} | {amb.get('tela')} | toque={amb.get('toque')}")
    print(f"    abriu {start.astimezone(BRT):%H:%M:%S} BRT | fim {fim.astimezone(BRT):%H:%M:%S} BRT | dur {(ks[-1]-ks[0])/1000:.0f}s | {'VIVA' if (agora-fim).total_seconds()<=6 else 'morta ha %.0fs'%((agora-fim).total_seconds())} | batidas={len(ks)}")
    print(f"    gaps: {gs}")
    print(f"    scripts: {sc[0].split(']',1)[1].strip() if sc else 'NENHUM'} | globais: {gl[0].split(']',1)[1].strip() if gl else 'NENHUM'}")
    print(f"    build gerado={gerado}")
    print(f"    eventos ({len(evs)}):")
    for m,x in evs[-6:]:
        print(f"      +{m/1000:.0f}s {x[:150]}")
    print()
