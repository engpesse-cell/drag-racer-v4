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
mac=[d for d in rows if (d.get('ambiente') or {}).get('plataforma')=='MacIntel']
sess={}
for d in mac: sess.setdefault(d['sessao'],[]).append(d)
tot_uniq=set(); tot_all=0
for sid,evs in sorted(sess.items(), key=lambda kv: kv[1][0]['_t']):
    evs.sort(key=lambda x:x['_t'])
    uniq=[]; seen=set()
    for d in evs:
        for l in (d.get('linhas') or []):
            tot_all+=1
            if l not in seen:
                seen.add(l); uniq.append((d['_t'],l))
    errs=[u for u in uniq if '[erro]' in u[1] or '[promise]' in u[1] or '[console' in u[1]]
    telas=[re.sub(r'^\+\d+ms\s*','',u[1]) for u in uniq if '[tela]' in u[1]]
    clicks=[u for u in uniq if '[click]' in u[1]]
    a=evs[0].get('ambiente') or {}
    print(f"{sid} {evs[0]['_t'].strftime('%H:%M')}-{evs[-1]['_t'].strftime('%H:%M')} n={len(evs):3} unicos={len(uniq):4} erros_unicos={len(errs):3} telas={telas} clicks={len(clicks)}")
    for t,l in errs[:4]: print("      ", t.strftime('%H:%M:%S'), re.sub(r'^\+\d+ms\s*','',l)[:110])
print("\ntotal linhas repetidas:", tot_all, "unicas:", len(uniq))
