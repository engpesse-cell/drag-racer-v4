import json
from datetime import datetime
P='/root/arrancada/logs/acessos-2026-11-17.jsonl'
recs=[]
for line in open(P):
    line=line.strip()
    if not line: continue
    d=json.loads(line); d['ts']=datetime.fromisoformat(d['_servidor_quando']); recs.append(d)

for s in ['smwkieeefjcc1m','smwkop4xmjc0nu','smwkoqkg001g94']:
    ev=sorted([d for d in recs if d['sessao']==s], key=lambda x:x['ts'])
    print('\n##',s,'| beats',len(ev))
    mx=0
    for a,b in zip(ev,ev[1:]):
        ds=(b['ts']-a['ts']).total_seconds()
        dc=(b['ms_desde_abertura']-a['ms_desde_abertura'])/1000.0
        mx=max(mx,ds)
        flag=' <<< BURACO' if ds>4 else ''
        if ds>4 or abs(ds-dc)>1.0:
            print('   srvt %.1fs | cliente %.1fs | %s -> %s%s' % (ds,dc,a['ts'].strftime('%H:%M:%S'),b['ts'].strftime('%H:%M:%S'),flag))
    print('   maior delta entre batidas: %.1fs' % mx)
    print('   duracao total (1a->ultima): %.1fs | enviados final=%s' % ((ev[-1]['ts']-ev[0]['ts']).total_seconds(), ev[-1].get('enviados')))
