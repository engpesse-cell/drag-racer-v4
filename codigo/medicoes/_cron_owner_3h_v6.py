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
    t0=datetime.fromisoformat(amb['quando'].replace('Z','+00:00')) if amb.get('quando') else recs[0][0]
    t1=recs[-1][0]
    bts=sorted({r[0] for r in recs if r[1]['tipo']=='batida'})
    gaps=[((a-t0).total_seconds(),(b-a).total_seconds()) for a,b in zip(bts,bts[1:]) if (b-a).total_seconds()>4]
    last=max(recs,key=lambda r:r[0])[1]
    linhas=last.get('linhas') or []
    def find(tag):
        for x in linhas:
            if tag in x: return x
        return None
    ev=[x for x in linhas if re.match(r'\+\d+ms \[(pointerdown|click|tela|erro|promise|TRAVA|console|resultado|fim|largada)',x)]
    rows.append(dict(id=sid,kind=kind,t0=t0,t1=t1,dur=(t1-t0).total_seconds(),n=len(bts),
        nb=len([r for r in recs if r[1]['tipo']=='batida']),gaps=gaps,
        scripts=find('[scripts]'),glob=find('[globais]'),build=find('[build]'),ev=ev[-6:],amb=amb))
rows.sort(key=lambda x:x['t0'])

for kind in ('REAL-MAC','EMUL-iPhone'):
    sub=[r for r in rows if r['kind']==kind]
    print('#'*90); print(kind,'sessoes:',len(sub))
    for o in sub:
        print('-'*90)
        print(f"{o['id']} {cet(o['t0'])}->{cet(o['t1'])} dur={o['dur']:.0f}s beats={o['nb']} tela={o['amb'].get('tela')} idioma={o['amb'].get('idioma')}")
        gs=[(round(a),round(g,1)) for a,g in o['gaps']]
        print(f"  GAPS>4s n={len(gs)}: {gs[:10]}")
        print(f"  scripts: {(o['scripts'] or 'NAO ENVIADO')[8:220]}")
        print(f"  globais: {(o['glob'] or 'NAO ENVIADO')[8:140]}")
        print(f"  build_reported: {(o['build'] or 'NAO ENVIADO')[:170]}")
        for e in o['ev']: print("   ev:",e[:170])
print()
rest=[r for r in rows if r['kind'] not in ('REAL-MAC','EMUL-iPhone')]
print('OUTRAS:',[(r['kind'],r['id']) for r in rest])
