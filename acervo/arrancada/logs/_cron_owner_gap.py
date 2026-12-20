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
for sid in ('smwl0dq8j9m6vo','smwl05sac1ht0z','smwkr5xzd1uwek'):
    evs=sorted([d for d in mac if d['sessao']==sid], key=lambda x:x['_t'])
    if not evs: continue
    print(f"\n=== {sid} {evs[0]['_t'].strftime('%H:%M:%S')} -> {evs[-1]['_t'].strftime('%H:%M:%S')} n={len(evs)}")
    print("skew cliente-servidor:", (lambda a,s: round((a-s).total_seconds()))(
        datetime.fromisoformat((evs[-1].get('ambiente') or {}).get('quando','2000-01-01T00:00:00Z').replace('Z','+00:00')), evs[-1]['_t']), "s")
    prev=None
    for d in evs:
        if prev:
            g=(d['_t']-prev['_t']).total_seconds()
            if g>4:
                print(f"   buraco {g:6.1f}s  {prev['_t'].strftime('%H:%M:%S')} -> {d['_t'].strftime('%H:%M:%S')}  (batida {d['enviados']})")
        prev=d
    # eventos: ultima linha com conteudo por batida, contagem de erros por tipo
    errs={}
    for d in evs:
        for l in (d.get('linhas') or []):
            b=re.sub(r'^\+\d+ms\s*','',l)
            if b.startswith('[erro]') or b.startswith('[promise]') or b.startswith('[console'):
                k=b[:60]; errs[k]=errs.get(k,0)+1
    print("   erros por tipo:", dict(sorted(errs.items(), key=lambda kv:-kv[1])[:6]))
    print("   total linhas:", sum(len(d.get('linhas') or []) for d in evs))
