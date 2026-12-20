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
    ts=parse(d.get('_servidor_quando'))
    tq=parse(amb.get('quando'))
    ms=amb.get('ms_desde_abertura')
    t=tq+dt.timedelta(milliseconds=ms) if (tq and ms is not None) else ts
    if t is None: continue
    s=d.get('sessao') or '?'
    r=sess[s]
    r['ua']=r['ua'] or ua
    r['recs'].append({'t':t,'ts':ts,'d':d})

owners=[]
for s,r in sess.items():
    ua=r['ua']
    if not ('Macintosh' in ua or 'iPhone' in ua): continue
    r['recs'].sort(key=lambda x:x['t'])
    owners.append((r['recs'][0]['t'], r['recs'][-1]['t'], s, ua, r['recs']))
owners.sort()

print("SESSOES DONO NA JANELA (por ultima batida >= %s):"%T0.isoformat())
for a,b,s,ua,recs in owners:
    if b < T0: continue
    gaps=[]
    for i in range(1,len(recs)):
        g=(recs[i]['t']-recs[i-1]['t']).total_seconds()
        if g>4: gaps.append((round((recs[i-1]['t']-a).total_seconds(),1), round(g,1)))
    print(f"\n### {s} | {len(recs)} recs")
    print(f"  abre {a.isoformat()}  fecha {b.isoformat()}  dur={(b-a).total_seconds():.0f}s")
    print(f"  UA: {ua}")
    print(f"  buracos>4s: {gaps[:12]}{' ...' if len(gaps)>12 else ''}  total={len(gaps)}")
