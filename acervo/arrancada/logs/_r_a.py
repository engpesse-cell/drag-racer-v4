import json,re,collections,datetime as dt
P='/root/arrancada/logs/acessos-2026-11-17.jsonl'
NOW=dt.datetime(2026,11,17,19,1,31,tzinfo=dt.timezone.utc)
W0=NOW-dt.timedelta(hours=3)

def pt(s):
    s=s.replace('Z','+00:00')
    d=dt.datetime.fromisoformat(s)
    return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)
def brl(d): return (d+dt.timedelta(hours=-3)).strftime('%H:%M:%S')  # Brasília
def cet(d): return d.strftime('%H:%M:%S')  # server UTC/CET label

S=collections.defaultdict(list)
for l in open(P):
    try: d=json.loads(l)
    except: continue
    ua=d.get('_ua') or ''
    if 'Macintosh' in ua or 'iPhone' in ua:
        S[d['sessao']].append(d)

rows=[]
for sid,v in S.items():
    v.sort(key=lambda x: x.get('_servidor_quando') or '')
    ts=[pt(x['_servidor_quando']) for x in v]
    cq=[]
    for x in v:
        q=(x.get('ambiente') or {}).get('quando')
        if q: cq.append(pt(q))
    rows.append((sid,min(ts),max(ts),len(v),v,min(cq) if cq else None,max(cq) if cq else None))

win=[r for r in rows if r[2]>=W0]
win.sort(key=lambda r:r[1])
print('janela UTC',W0.isoformat(),'->',NOW.isoformat())
print('sessoes dono totais',len(rows),'na janela',len(win))
for sid,a,b,n,v,cqa,cqb in win:
    dev='iPhone' if 'iPhone' in (v[0].get('_ua') or '') else 'Mac'
    print(f'{sid:17s} {dev:6s} start_srv={a.strftime("%H:%M:%S")} end_srv={b.strftime("%H:%M:%S")} n={n:4d} dur={(b-a).total_seconds():6.0f}s')
