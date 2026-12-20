import json,collections,re
from datetime import datetime,timedelta

CUT=datetime.fromisoformat('2026-11-17T15:24:00+00:00')
LOG='/root/arrancada/logs/acessos-2026-11-17.jsonl'
def cet(t): return (t+timedelta(hours=1)).strftime('%H:%M:%S')

sess=collections.OrderedDict()
for l in open(LOG):
    try: d=json.loads(l)
    except: continue
    t=datetime.fromisoformat(d['_servidor_quando'])
    if t<CUT: continue
    u=d.get('_ua') or ''
    if not ('Macintosh' in u or 'iPhone' in u): continue
    amb=d.get('ambiente') or {}
    plat=amb.get('plataforma','?')
    kind='REAL-MAC' if plat=='MacIntel' else ('EMUL-iPhone' if plat.startswith('Linux') else 'INDEF:'+plat)
    s=sess.setdefault((d['sessao'],kind),{'recs':[],'amb':amb})
    s['recs'].append((t,d))
    if amb and not s['amb']: s['amb']=amb

rows=[]
for (sid,kind),s in sess.items():
    recs=s['recs']; amb=s['amb'] or {}
    ab=[(t,d) for t,d in recs if d['tipo']=='abertura-principal']
    ast=ab[0][0] if ab else recs[0][0]
    skew=None
    if amb.get('quando'):
        skew=(ast-datetime.fromisoformat(amb['quando'].replace('Z','+00:00'))).total_seconds()
    t1=recs[-1][0]
    bts=sorted({float(x) for x in [r[0].timestamp() for r in recs if r[1]['tipo']=='batida']})
    gaps=[(b-a, a-ast.timestamp()) for a,b in zip(bts,bts[1:]) if (b-a)>4]
    last=max(recs,key=lambda r:r[0])[1]
    linhas=last.get('linhas') or []
    def find(tag):
        for x in linhas:
            if tag in x: return x
        return None
    ev=[x for x in linhas if re.match(r'\+\d+ms \[(pointerdown|click|tela|erro|promise|TRAVA|console|resultado|fim|largada)',x)]
    rows.append(dict(id=sid,kind=kind,t0=ast,t1=t1,dur=(t1-ast).total_seconds(),nbeat=len(bts),
        gapn=len(gaps),gaps=gaps,skew=skew,scripts=find('[scripts]'),glob=find('[globais]'),
        build=find('[build]'),ev=ev[-6:],amb=amb,beats_all=len(recs)))
rows.sort(key=lambda x:x['t0'])

for kind in ('REAL-MAC','EMUL-iPhone'):
    sub=[r for r in rows if r['kind']==kind]
    print('#'*80); print(kind,'sessoes:',len(sub))
    for o in sub:
        print(f"{o['id']} {cet(o['t0'])}->{cet(o['t1'])} dur={o['dur']:.0f}s beats={o['nbeat']} skew={o['skew']} gaps>4s={o['gapn']}")
        if o['gaps']:
            print("   gaps (at_s, len_s):",[(round(a),round(g,1)) for g,a in o['gaps']][:14])
        print("   scripts:",(o['scripts'] or 'NAO ENVIADO')[:150])
        print("   globais:",(o['glob'] or 'NAO ENVIADO')[:90])
        print("   ult_ev:",[e.split('] ',1)[1][:75] for e in o['ev']])
print()
print('#### SESSAO MAIS RECENTE POR TIPO')
for kind in ('REAL-MAC','EMUL-iPhone'):
    sub=[r for r in rows if r['kind']==kind]
    if not sub: continue
    o=max(sub,key=lambda x:x['t1'])
    print(kind,o['id'],'terminou(servidor)',o['t1'].isoformat())
