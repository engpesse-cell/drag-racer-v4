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

def is_dono(ua): return ('Macintosh' in ua) or ('iPhone' in ua)

recs=[]
for arq in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(arq, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: d=json.loads(ln)
        except Exception: continue
        recs.append(d)

por=collections.defaultdict(list)
for d in recs:
    ua=(d.get('ambiente') or {}).get('ua') or d.get('_ua') or ''
    if not is_dono(ua): continue
    por[d.get('sessao')].append(d)

MK=('[pointerdown]','[pointerup]','[tela]','[clique]','[toque]','[tap]','[promise]','[erro]','[error]','[unhandled]')

sel=[]
for sid,ev in por.items():
    qs=[p((d.get('ambiente') or {}).get('quando')) for d in ev]
    qs=[q for q in qs if q]
    if not qs: continue
    start=min(qs)
    ms=[d.get('ms_desde_abertura') for d in ev if isinstance(d.get('ms_desde_abertura'),int)]
    if not ms: 
        # abertura-principal only
        fim=start
    else:
        fim=start+timedelta(milliseconds=max(ms))
    if fim < corte: continue
    sel.append((start,fim,sid,ev))

sel.sort()
print("AGORA (BRT) =", agora.astimezone(BRT).strftime('%d/%m %H:%M:%S'), "| janela desde", corte.astimezone(BRT).strftime('%H:%M:%S'), "BRT")
print("sessoes do dono na janela:", len(sel))
print()

for start,fim,sid,ev in sel:
    ev.sort(key=lambda d: (d.get('ms_desde_abertura') if isinstance(d.get('ms_desde_abertura'),int) else -1))
    amb=ev[0].get('ambiente') or {}
    ua=amb.get('ua') or ev[0].get('_ua')
    # unifica por ms
    bat={}
    for d in ev:
        m=d.get('ms_desde_abertura')
        if not isinstance(m,int): continue
        bat[m]=d
    keys=sorted(bat)
    dur=(keys[-1]-keys[0])/1000 if keys else 0
    vivo=(agora-fim).total_seconds()
    print('='*78)
    print(f"SESSAO {sid}  [{ 'MAC' if 'Macintosh' in ua else 'IPHONE'}]  batidas={len(keys)}")
    print(f"UA: {ua}")
    print(f"url={amb.get('url')} plataforma={amb.get('plataforma')} tela={amb.get('tela')} toque={amb.get('toque')}")
    print(f"abriu {start.astimezone(BRT).strftime('%H:%M:%S')} BRT | ultima batida {fim.astimezone(BRT).strftime('%H:%M:%S')} BRT | durou {dur:.0f}s | ultima batida ha {vivo:.0f}s")
    print("estado:", "AINDA VIVA" if vivo<=6 else "MORTA (batidas pararam)")
    gaps=[]
    for a,b in zip(keys,keys[1:]):
        if (b-a)>4000: gaps.append((a,b,b-a))
    if not gaps: print("buraco>4s: nenhum")
    for a,b,g in gaps:
        print(f"buraco {g/1000:.1f}s: parou +{a/1000:.0f}s, voltou +{b/1000:.0f}s ({ (start+timedelta(milliseconds=b)).astimezone(BRT).strftime('%H:%M:%S')} BRT)")
    sc=[];gl=[];bd=[];tp=[]
    for m in keys:
        for x in (bat[m].get('linhas') or []):
            if '[scripts]' in x and x not in sc: sc.append(x)
            if '[globais]' in x and x not in gl: gl.append(x)
            if '[build]' in x and x not in bd: bd.append(x)
            if '[tempo]' in x and x not in tp: tp.append(x)
    print("scripts:", sc[0] if sc else "(sem linha [scripts])")
    print("globais:", gl[0] if gl else "(sem linha [globais])")
    if bd: print("build reportado:", bd[0][:260])
    # eventos unicos
    evs=[]
    seen=set()
    for m in keys:
        for x in (bat[m].get('linhas') or []):
            if any(k in x for k in MK):
                key=x.split(']',1)[-1][:90]
                if key in seen: continue
                seen.add(key); evs.append((m,x))
    print(f"eventos distintos: {len(evs)} | ultimos 5:")
    for m,x in evs[-5:]:
        print(f"   +{m/1000:.0f}s {x[:210]}")
    # ultimas linhas da ultima batida
    print("buffer final:")
    for x in (bat[keys[-1]].get('linhas') or [])[-4:]:
        print("    ", x[:210])
    print()
