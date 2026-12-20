import json, collections, re
from datetime import datetime, timezone, timedelta

P='/root/arrancada/logs/acessos-2026-11-17.jsonl'
recs=[]
with open(P) as f:
    for line in f:
        line=line.strip()
        if not line: continue
        d=json.loads(line)
        ua=d.get('_ua') or (d.get('ambiente') or {}).get('ua','')
        d['_ua0']=ua
        d['ts']=datetime.fromisoformat(d['_servidor_quando'])
        recs.append(d)

for target in ['sem-id','smwkieeefjcc1m','smwkop4xmjc0nu','smwkoqkg001g94']:
    ev=[d for d in recs if d['sessao']==target]
    print('\n########',target,'beats',len(ev))
    for d in ev:
        ua=d['_ua0']
        amb=d.get('ambiente') or {}
        print('  %s tipo=%-18s motivo=%-12s ms=%s env=%s ua=%s ip=%s senv=%s' % (
            d['ts'].strftime('%H:%M:%S.%f')[:12], d.get('tipo'), d.get('motivo'), d.get('ms_desde_abertura'),
            d.get('enviados'), ua[:45], d.get('_ip'),
            (amb.get('quando') or '')[:19]))
