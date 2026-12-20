import json, collections
from datetime import datetime, timezone, timedelta
P='/root/arrancada/logs/acessos-2026-11-17.jsonl'
recs=[]
with open(P) as f:
    for line in f:
        line=line.strip()
        if not line: continue
        d=json.loads(line); d['ts']=datetime.fromisoformat(d['_servidor_quando'])
        d['_ua0']=d.get('_ua') or (d.get('ambiente') or {}).get('ua','')
        recs.append(d)

print('ULTIMO REGISTRO NO ARQUIVO:', recs[-1]['ts'].isoformat(), recs[-1]['sessao'], recs[-1]['_ua0'][:40])
# eventos (nao-batida) da sessao 2
ev2=[d for d in recs if d['sessao']=='smwkoqkg001g94']
ev2.sort(key=lambda x:x['ts'])
print('\n--- S2 eventos por batida (unica vez) ---')
seen=set()
for d in ev2:
    for L in (d.get('linhas') or []):
        if L.startswith('[TRAVA]') or 'TRAVA' in L: continue
        if L in seen: continue
        seen.add(L)
        print(' [%s] %s' % (d['ts'].strftime('%H:%M:%S'), L[:260]))
print('\nS2 ultimo beat ms=%s enviados=%s' % (ev2[-1]['ms_desde_abertura'], ev2[-1]['enviados']))
print('S2 ultimas 5 linhas do ultimo beat:')
for L in ev2[-1]['linhas'][-5:]: print('   ', L[:200])
print('\nS1 ultimas 5 linhas do ultimo beat:')
ev1=[d for d in recs if d['sessao']=='smwkop4xmjc0nu']; ev1.sort(key=lambda x:x['ts'])
for L in ev1[-1]['linhas'][-5:]: print('   ', L[:200])
print('\nSMWKIE (Mac) ultimas 5 linhas do ultimo beat:')
ev3=[d for d in recs if d['sessao']=='smwkieeefjcc1m']; ev3.sort(key=lambda x:x['ts'])
for L in ev3[-1]['linhas'][-5:]: print('   ', L[:200])
