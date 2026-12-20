import json,re,collections
from datetime import datetime,timedelta
LOG='/root/arrancada/logs/acessos-2026-11-17.jsonl'
CUT=datetime.fromisoformat('2026-11-17T15:24:00+00:00')   # 16:24 CET
def cet(t): return (t+timedelta(hours=1)).strftime('%H:%M:%S')
allr=collections.defaultdict(list)
for l in open(LOG):
    try:d=json.loads(l)
    except:continue
    a=d.get('ambiente') or {}
    if a.get('plataforma')!='MacIntel': continue
    allr[d['sessao']].append(d)

rows=[]
for sid,recs in allr.items():
    recs.sort(key=lambda d:d['_servidor_quando'])
    emjanela=any(datetime.fromisoformat(d['_servidor_quando'])>=CUT for d in recs)
    if not emjanela: continue
    amb=next((d['ambiente'] for d in recs if d.get('ambiente')),{})
    ab=[d for d in recs if d['tipo']=='abertura-principal']
    ast=datetime.fromisoformat(ab[0]['_servidor_quando']) if ab else datetime.fromisoformat(recs[0]['_servidor_quando'])
    bts=sorted({datetime.fromisoformat(d['_servidor_quando']) for d in recs if d['tipo']=='batida'})
    gaps=[((a-ast).total_seconds(),(b-a).total_seconds()) for a,b in zip(bts,bts[1:]) if (b-a).total_seconds()>4]
    ev={}
    for d in recs:
        for x in d.get('linhas') or []:
            m=re.match(r'\+(\d+)ms',x)
            if m: ev.setdefault(int(m.group(1)),x)
    keys=sorted(ev)
    ult=[ev[k] for k in keys[-5:]]
    def scr(tag):
        for d in recs:
            for x in d.get('linhas') or []:
                if tag in x: return x
        return None
    rows.append((ast,bts[-1] if bts else ast,amb.get('tela'),len(bts),gaps,scr('[scripts]'),scr('[globais]'),ult,keys[-1] if keys else 0))
rows.sort()
prev=None
for ast,ult_t,tela,nb,gaps,scr,glob,ult,ultms in rows:
    dur=(ult_t-ast).total_seconds()
    folga='' if prev is None else f' +{(ast-prev).total_seconds():.0f}s desde anterior'
    print('-'*100)
    print(f"ABRIU {cet(ast)}  ULTIMA {cet(ult_t)}  dur={dur:.0f}s  batidas={nb}  tela={tela}{folga}")
    g=[f'{round(a)}s:{round(x,1)}s' for a,x in gaps]
    print(f"  buracos>4s ({len(g)}): {' '.join(g[:10])}{' ...' if len(g)>10 else ''}")
    print(f"  scripts: {scr[8:200] if scr else 'NAO ENVIADO'}")
    print(f"  globais: {glob[8:80] if glob else 'NAO ENVIADO'}")
    print(f"  ult_evento_ms=+{ultms}ms  ultimos 5:")
    for u in ult: print('    ',u[:120].replace('\n',' '))
    prev=ult_t
