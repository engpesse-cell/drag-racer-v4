import json, collections, sys
from datetime import datetime, timezone, timedelta

P='/root/arrancada/logs/acessos-2026-11-17.jsonl'
now=datetime(2026,11,17,12,48,tzinfo=timezone.utc)
cut=now-timedelta(hours=3)

sess=collections.defaultdict(list)
uas=collections.Counter()
tipos=collections.Counter()
bad=0
with open(P) as f:
    for line in f:
        line=line.strip()
        if not line: continue
        try: d=json.loads(line)
        except Exception: bad+=1; continue
        amb=d.get('ambiente') or {}
        ua=amb.get('ua','')
        uas[ua[:60]]+=1
        tipos[d.get('tipo')]+=1
        sess[d.get('sessao')].append(d)

print('linhas ruins:',bad)
print('tipos:',dict(tipos))
print('--- UAs ---')
for k,v in uas.most_common(15): print(v,'|',k)

own=[k for k,v in sess.items() if any('Macintosh' in (x.get('ambiente') or {}).get('ua','') or 'iPhone' in (x.get('ambiente') or {}).get('ua','') for x in v)]
print('\nsessoes do dono (arquivo todo):',len(own))

def qts(x):
    q=(x.get('ambiente') or {}).get('quando')
    if not q: return None
    return datetime.fromisoformat(q.replace('Z','+00:00'))

inw=[]
for k in own:
    ev=sess[k]
    ts=[qts(x) for x in ev if qts(x)]
    if not ts: continue
    t0,t1=min(ts),max(ts)
    inw.append((t0,t1,k,ev))

print('\n=== janela 3h (desde %s UTC) ===' % cut.isoformat())
for t0,t1,k,ev in sorted(inw):
    print('%-18s %s -> %s  batidas=%d  dentro=%s' % (k, t0.isoformat(), t1.isoformat(), len(ev), t1>=cut))
