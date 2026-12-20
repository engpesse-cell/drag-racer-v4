import json,collections,re
from datetime import datetime,timedelta,timezone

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
    key=(d['sessao'], 'iOS' if 'iPhone' in u else 'macOS')
    s=sess.setdefault(key,{'recs':[],'ua':u,'ip':d.get('_ip')})
    s['recs'].append((t,d,amb))

out=[]
for (sid,plat),s in sess.items():
    recs=s['recs']
    amb=next((a for _,_,a in recs if a),{}) or {}
    # abertura
    ab=next((d for _,d,_ in recs if d['tipo']=='abertura-principal'),None)
    t0=datetime.fromisoformat(amb['quando'].replace('Z','+00:00')) if amb.get('quando') else recs[0][0]
    t1=recs[-1][0]
    dur=(t1-t0).total_seconds()
    # batidas (timestamps unicos, ordenados)
    bts=sorted({r[0] for r in recs if r[1]['tipo']=='batida'})
    gaps=[]
    for a,b in zip(bts,bts[1:]):
        g=(b-a).total_seconds()
        if g>4: gaps.append(((a-t0).total_seconds(),g))
    last=max(recs,key=lambda r:r[0])[1]
    linhas=last.get('linhas') or []
    def find(tag):
        for x in linhas:
            if tag in x: return x
        return None
    scripts=find('[scripts]'); glob=find('[globais]'); build=find('[build]')
    # eventos (exclui ruido tecnico)
    ev=[x for x in linhas if re.match(r'\+\d+ms \[(pointerdown|click|tela|touch|tecla|erro|promise|TRAVA|console|conclusao|largada|fim|resultado)',x)]
    out.append(dict(id=sid,plat=plat,t0=t0,t1=t1,dur=dur,n=len(bts),gaps=gaps,
        scripts=scripts,glob=glob,build=build,ev=ev[-6:],ab=bool(ab),
        tela=amb.get('tela'),url=amb.get('url'),ip=s['ip'],
        primeiro_beat=(bts[0]-t0).total_seconds() if bts else None))

out.sort(key=lambda x:x['t0'])
print("TOTAL SESSOES DONO (3h, 16:24-19:24 CET):",len(out))
print()
for o in out:
    print("="*100)
    print(f"{o['id']} [{o['plat']}] {cet(o['t0'])}->{cet(o['t1'])} dur={o['dur']:.0f}s beats={o['n']} 1o_beat={o['primeiro_beat']}s tela={o['tela']} ab={o['ab']}")
    print(f"  gaps>4s: {[(round(a),round(g,1)) for a,g in o['gaps']][:12]}{' ...' if len(o['gaps'])>12 else ''} total={len(o['gaps'])}")
    print(f"  scripts: {(o['scripts'] or 'NAO ENVIADO')[:200]}")
    print(f"  globais: {(o['glob'] or 'NAO ENVIADO')[:120]}")
    print(f"  build: {(o['build'] or 'NAO ENVIADO')[:160]}")
    print("  ultimos eventos:")
    for e in o['ev']: print("    ",e[:180])
