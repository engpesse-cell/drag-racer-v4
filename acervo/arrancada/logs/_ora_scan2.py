import json, collections, re
from datetime import datetime, timezone, timedelta

P='/root/arrancada/logs/acessos-2026-11-17.jsonl'
now=datetime.now(timezone.utc)
cut=now-timedelta(hours=3)
print('agora UTC', now.isoformat(), '| corte', cut.isoformat())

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

def is_owner(u): return ('Macintosh' in u) or ('iPhone' in u)

byses=collections.defaultdict(list)
for d in recs:
    if is_owner(d['_ua0']):
        byses[d['sessao']].append(d)

print('sessoes dono total:',len(byses))
for s,ev in sorted(byses.items(), key=lambda kv: kv[1][0]['ts']):
    ev.sort(key=lambda x:x['ts'])
    t0,t1=ev[0]['ts'],ev[-1]['ts']
    flag='DENTRO' if t1>=cut else 'fora'
    print('%-18s %s -> %s  dur=%5.1fs beats=%3d enviados=%s %s' % (s, t0.strftime('%H:%M:%S'), t1.strftime('%H:%M:%S'), (t1-t0).total_seconds(), len(ev), ev[-1].get('enviados'), flag))
