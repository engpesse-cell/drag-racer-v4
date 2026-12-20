import json,re,collections
from datetime import datetime,timedelta
LOG='/root/arrancada/logs/acessos-2026-11-17.jsonl'
def cet(t): return (t+timedelta(hours=1)).strftime('%H:%M:%S')
# pega por sessao todos os registros ordenados; eventos vem no backlog cumulativo
alvos=['smwkv5jtjwvbvx','smwl0dq8j9m6vo','smwkun7tv5lw6l','smwkzvbfccnl26','smwl05sac1ht0z']
buckets=collections.defaultdict(list)
for l in open(LOG):
    try:d=json.loads(l)
    except:continue
    if d.get('sessao') in alvos: buckets[d['sessao']].append(d)
for sid in alvos:
    recs=sorted(buckets[sid],key=lambda d:d['_servidor_quando'])
    if not recs: continue
    print('='*95); print(sid,'n=',len(recs))
    bts=[datetime.fromisoformat(d['_servidor_quando']) for d in recs if d['tipo']=='batida']
    print('  inicio',cet(bts[0]),'fim',cet(bts[-1]))
    # eventos unicos do ultimo backlog
    ev={}
    for d in recs:
        for x in d.get('linhas') or []:
            m=re.match(r'\+(\d+)ms \[([^\]]+)\]',x)
            if m: ev.setdefault(x,None)
    evs=[]
    for x in ev:
        m=re.match(r'\+(\d+)ms',x); evs.append((int(m.group(1)),x))
    evs.sort()
    # gaps
    for a,b in zip(bts,bts[1:]):
        g=(b-a).total_seconds()
        if g>4:
            t0=bts[0]
            print(f'  BURACO {g:5.1f}s  apos s+{(a-t0).total_seconds():.0f}')
            # ultimos 3 eventos antes (ms desde abertura)
            ms_antes=(a-t0).total_seconds()*1000
            pre=[e for e in evs if e[0]<=ms_antes][-3:]
            pos=[e for e in evs if e[0]>ms_antes][:2]
            for p in pre: print('      ANTES:',p[1][:150])
            for p in pos: print('      DEPOIS:',p[1][:150])
    print('  --- ARVORE DE EVENTOS FINAIS (ultimos 10 do backlog):')
    for e in evs[-10:]: print('    ',e[1][:170])
