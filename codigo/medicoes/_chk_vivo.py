import json
from datetime import datetime,timezone
mx=None;n=0
for l in open('/root/arrancada/logs/acessos-2026-11-17.jsonl'):
    try: d=json.loads(l)
    except: continue
    if d.get('sessao')=='smwl0dq8j9m6vo':
        n+=1
        s=d['_servidor_quando']
        if mx is None or s>mx: mx=s
print('batidas da sessao viva:',n)
print('ultima batida (UTC):',mx)
print('agora (UTC):',datetime.now(timezone.utc).isoformat())
