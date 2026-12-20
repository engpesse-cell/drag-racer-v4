import json,re,collections
LOG='/root/arrancada/logs/acessos-2026-11-17.jsonl'
from datetime import datetime,timedelta
CUT=datetime.fromisoformat('2026-11-17T15:24:00+00:00')
trava=[]; tags=collections.Counter(); amostra={}
for l in open(LOG):
    try:d=json.loads(l)
    except:continue
    t=datetime.fromisoformat(d['_servidor_quando'])
    if t<CUT: continue
    a=d.get('ambiente') or {}
    if a.get('plataforma')!='MacIntel': continue
    for x in d.get('linhas') or []:
        m=re.match(r'\+(\d+)ms \[([^\]]+)\] (.*)',x)
        if not m: continue
        tags[m.group(2)]+=1
        amostra.setdefault(m.group(2),x)
        if 'TRAVA' in m.group(2): trava.append((d['sessao'],int(m.group(1)),x))
print('TAGS (sessoes MacIntel):')
for k,v in tags.most_common(30): print(f'  {k:12} {v:6}')
print()
print('AMOSTRAS:')
for k in ('TRAVA','erro','tempo','build','conclusao','resultado','promise'):
    if k in amostra: print(' ',k,'->',amostra[k][:240])
print()
print('TRAVA unicos:',len(set(x[2] for x in trava)))
for x in sorted(set(trava),key=lambda y:(y[0],y[1]))[:25]:
    print(' ',x[0],x[2][:200])
