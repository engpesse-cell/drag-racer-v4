import json, re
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
evs=sorted([d for d in mac if d['sessao']=='smwl0dq8j9m6vo'], key=lambda x:x['_t'])
c=Counter(); samples=[]
for d in evs:
    for l in (d.get('linhas') or []):
        if '[erro]' in l or '[promise]' in l or '[console' in l or '[TRAVA]' in l:
            c[l[:120]]+=1
            if len(samples)<6 and '[erro]' in l: samples.append((d['_t'].strftime('%H:%M:%S'), l))
print("== mensagens distintas (sessao 18:11-18:27):")
for k,v in c.most_common(12): print(f"{v:5}  {k}")
print("\n== amostras [erro]:")
for t,l in samples: print(t, "|", l[:300])
# contexto: o que veio ANTES do primeiro [erro] erro @ ?:0 e do primeiro promise
flat=[]
for d in evs:
    for l in (d.get('linhas') or []):
        flat.append((d['_t'].strftime('%H:%M:%S'), l))
for i,(t,l) in enumerate(flat):
    if "Can't find variable: falhou" in l:
        print("\n== contexto do primeiro 'falhou' (idx",i,"):")
        for tt,ll in flat[max(0,i-6):i+2]: print("  ",tt, ll[:190])
        break
for i,(t,l) in enumerate(flat):
    if '[erro] erro @ ?:0' in l:
        print("\n== contexto do primeiro 'erro @ ?:0' (idx",i,"):")
        for tt,ll in flat[max(0,i-8):i+2]: print("  ",tt, ll[:190])
        break
