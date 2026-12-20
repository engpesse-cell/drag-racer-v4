import json, re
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
rows.sort(key=lambda d:d['_t'])
last=rows[-1]
print("ultima linha do log:", last['_servidor_quando'], last['sessao'], (last.get('ambiente') or {}).get('plataforma'))
print("horas sem nenhuma batida (qualquer UA):", round((datetime.now(timezone.utc)-last['_t']).total_seconds()/60,1), "min")
mac=[d for d in rows if (d.get('ambiente') or {}).get('plataforma')=='MacIntel' and d['sessao']=='smwl0dq8j9m6vo']
seen=set(); out=[]
for d in mac:
    for l in (d.get('linhas') or []):
        if l in seen: continue
        seen.add(l); out.append(l)
print("\n== timeline unica da ULTIMA sessao do dono (57 linhas):")
for l in out:
    b=re.sub(r'^\+\d+ms\s*','',l)
    m=re.match(r'\+(\d+)ms',l)
    ms=int(m.group(1)) if m else 0
    print(f"  t+{ms/1000:7.1f}s  {b[:150]}")
