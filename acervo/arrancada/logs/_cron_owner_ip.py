import json, glob
from datetime import datetime, timezone, timedelta
CUT=datetime.now(timezone.utc)-timedelta(hours=3)
rows=[]
for line in open('/root/arrancada/logs/acessos-2026-11-17.jsonl',encoding='utf-8'):
    line=line.strip()
    if not line: continue
    try: d=json.loads(line)
    except: continue
    try: t=datetime.fromisoformat(d['_servidor_quando'].replace('Z','+00:00'))
    except: continue
    if t<CUT: continue
    d['_t']=t; rows.append(d)
# padroes UA/ip
from collections import Counter
c=Counter()
for d in rows:
    a=d.get('ambiente') or {}
    key=(d.get('_ip'), a.get('plataforma'), (a.get('ua') or d.get('_ua') or '')[:40], 'amb' if a else 'SEM-AMB')
    c[key]+=1
print("== padroes (ip, plataforma, ua40, amb):")
for k,v in c.most_common():
    print(v, k)
print()
print("== linhas que comecam com [scripts] ou [globais] (qualquer UA, ult3h):")
n=0
for d in rows:
    for l in (d.get('linhas') or []):
        if l.startswith('[scripts]') or l.startswith('[globais]'):
            n+=1
            if n<=12: print(d['_t'].strftime('%H:%M:%S'), d['sessao'][:14], (d.get('ambiente') or {}).get('plataforma'), '|', l[:300])
print("total linhas scripts/globais:", n)
