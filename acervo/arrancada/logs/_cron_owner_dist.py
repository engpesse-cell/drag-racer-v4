import json
from collections import Counter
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
mac=[d for d in rows if (d.get('ambiente') or {}).get('plataforma')=='MacIntel']
for sid in ('smwl0dq8j9m6vo','smwl05sac1ht0z','smwl0bkk9hh8sv','smwkr5xzd1uwek'):
    evs=sorted([d for d in mac if d['sessao']==sid], key=lambda x:x['_t'])
    if not evs: continue
    gs=[round((b['_t']-a['_t']).total_seconds(),1) for a,b in zip(evs,evs[1:])]
    big=[g for g in gs if g>4]
    c=Counter('12s' if 11<=g<=13 else ('40-44s' if 40<=g<=44 else ('5-11s' if g<11.9 else 'outro')) for g in big)
    print(sid, "batidas",len(evs), "buracos>4s:",len(big), dict(c), "maior:",max(gs) if gs else 0,
          "| intervalo tipico (mediana):", sorted(gs)[len(gs)//2] if gs else 0)
