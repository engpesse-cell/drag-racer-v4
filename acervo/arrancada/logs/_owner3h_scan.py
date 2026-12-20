import json, datetime as dt
from collections import defaultdict

F='/root/arrancada/logs/acessos-2026-11-17.jsonl'
NOW=dt.datetime(2026,11,17,21,37,0, tzinfo=dt.timezone.utc)
T0=NOW-dt.timedelta(hours=3)

def parse(q):
    if not q: return None
    q=q.replace('Z','+00:00')
    try: return dt.datetime.fromisoformat(q)
    except: return None

sess=defaultdict(lambda: {'recs':[], 'ua':''})
for line in open(F, encoding='utf-8', errors='replace'):
    line=line.strip()
    if not line: continue
    try: d=json.loads(line)
    except: continue
    amb=d.get('ambiente',{}) or {}
    ua=amb.get('ua') or d.get('_ua') or ''
    t=parse(amb.get('quando')) or parse(d.get('_servidor_quando'))
    if t is None: continue
    s=d.get('sessao') or '?'
    r=sess[s]
    r['ua']=r['ua'] or ua
    r['recs'].append((t,d))

owners=[]
for s,r in sess.items():
    ua=r['ua']
    if not ('Macintosh' in ua or 'iPhone' in ua): continue
    ts=sorted(x[0] for x in r['recs'])
    owners.append((ts[0], ts[-1], s, ua, r['recs']))

owners.sort()
print("TOTAL sessoes dono (dia todo):", len(owners))
print("janela:", T0.isoformat(), "->", NOW.isoformat())
print()
inwin=[o for o in owners if o[1]>=T0]
print("SESSOES DONO NA JANELA:", len(inwin))
for a,b,s,ua,recs in inwin:
    print(f"  {s} | {a.isoformat()} -> {b.isoformat()} | {(b-a).total_seconds():.0f}s | {len(recs)} recs | {ua[:70]}")
