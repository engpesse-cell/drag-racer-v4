import json
from datetime import datetime
LOG='/root/arrancada/logs/acessos-2026-11-17.jsonl'
mn=None;mx=None;n=0
targets={'smwkzrw7mvfq5r','smwkzrxp18pwr6','smwkzdt5iv61zy1','smwkzt5iv61zy1','smwkzvbfccnl26'}
for l in open(LOG):
    try:d=json.loads(l)
    except: continue
    n+=1
    t=datetime.fromisoformat(d['_servidor_quando'])
    if mn is None or t<mn: mn=t
    if mx is None or t>mx: mx=t
    if d.get('sessao') in targets:
        a=d.get('ambiente') or {}
        print(d['sessao'],d['tipo'],'srv=',t.isoformat(),'cli=',a.get('quando'),'skew=',(t-datetime.fromisoformat(a['quando'].replace('Z','+00:00'))).total_seconds() if a.get('quando') else None, 'ms=',d.get('ms_desde_abertura'))
print('linhas',n,'min',mn.isoformat(),'max',mx.isoformat())
