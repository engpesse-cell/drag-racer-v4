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
def ismac(d):
    a=d.get('ambiente') or {}
    if a.get('plataforma')=='MacIntel': return True
    return False
mac=[d for d in rows if ismac(d)]
sess={}
for d in mac: sess.setdefault(d['sessao'],[]).append(d)
order=sorted(sess.items(), key=lambda kv: kv[1][0]['_t'])
for sid,evs in order:
    evs.sort(key=lambda x:x['_t'])
    print(f"\n=== {sid}  {evs[0]['_t'].strftime('%H:%M:%S')}->{evs[-1]['_t'].strftime('%H:%M:%S')}  n={len(evs)}")
    # todos eventos com ms
    allev=[]
    for d in evs:
        for l in (d.get('linhas') or []):
            m=re.match(r'\+(\d+)ms\s?(.*)', l)
            allev.append((int(m.group(1)) if m else -1, m.group(2) if m else l))
    # dedupe duplicatas consecutivas (mesmo texto)
    ded=[]
    for ms,txt in allev:
        if ded and ded[-1][1]==txt: continue
        ded.append((ms,txt))
    errs=[x for x in ded if '[erro]' in x[1] or '[console' in x[1] or '[promise]' in x[1] or '[TRAVA]' in x[1]]
    telas=[x for x in ded if '[tela]' in x[1]]
    print("  telas:", [t[1].replace('[tela] ','') for t in telas][:12])
    print("  erros/avisos:", len(errs))
    for ms,txt in errs[:6]: print(f"     +{ms} {txt[:150]}")
    print("  ULTIMOS 5:")
    for ms,txt in ded[-5:]: print(f"     +{ms} {txt[:180]}")
