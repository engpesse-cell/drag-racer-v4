import json,re
from datetime import datetime,timedelta
LOG='/root/arrancada/logs/acessos-2026-11-17.jsonl'
def cet(t): return (t+timedelta(hours=1)).strftime('%H:%M:%S')
TARGET='smwl0dq8j9m6vo'
recs=[]
for l in open(LOG):
    try:d=json.loads(l)
    except:continue
    if d.get('sessao')==TARGET: recs.append(d)
recs.sort(key=lambda d:d['_servidor_quando'])
ab=[d for d in recs if d['tipo']=='abertura-principal'][0]
amb=ab['ambiente']
ast=datetime.fromisoformat(ab['_servidor_quando'])
cli0=datetime.fromisoformat(amb['quando'].replace('Z','+00:00'))
skew=(ast-cli0).total_seconds()
print('abertura servidor',cet(ast),'| cliente',amb['quando'],'| skew',round(skew,2))
bts=sorted({datetime.fromisoformat(d['_servidor_quando']) for d in recs if d['tipo']=='batida'})
print('batidas',len(bts),cet(bts[0]),'->',cet(bts[-1]))
# eventos unicos
ev={}
for d in recs:
    for x in d.get('linhas') or []:
        m=re.match(r'\+(\d+)ms \[([^\]]+)\] (.*)',x)
        if m: ev.setdefault(int(m.group(1)),x)
print('eventos unicos',len(ev))
gaps=[(a,b,(b-a).total_seconds()) for a,b in zip(bts,bts[1:]) if (b-a).total_seconds()>4]
print('gaps>4s:',len(gaps))
def ev_no_gap(g0,g1):
    lo=(g0-cli0).total_seconds()*1000; hi=(g1-cli0).total_seconds()*1000
    return [ev[k] for k in sorted(ev) if lo<=k<=hi]
print()
for a,b,g in gaps:
    dentro=ev_no_gap(a,b)
    print(f'BURACO {g:5.1f}s {cet(a)}->{cet(b)}')
    # ultimo evento antes
    antes=[ev[k] for k in sorted(ev) if k< (a-cli0).total_seconds()*1000]
    if antes: print('   antes:',antes[-1][:150])
    for x in dentro[:3]: print('   DENTRO:',x[:150])
print()
print('=== FINAL: ultimos 14 eventos')
for k in sorted(ev)[-14:]:
    print('  ',ev[k][:190])
