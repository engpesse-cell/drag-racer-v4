import json, glob, datetime as dt
from collections import defaultdict

NOW = dt.datetime(2026,11,18,2,35,20, tzinfo=dt.timezone.utc)  # server utc
WIN = dt.timedelta(hours=3)
since = NOW - WIN

def parse(ts):
    if not ts: return None
    try:
        return dt.datetime.fromisoformat(ts.replace('Z','+00:00'))
    except Exception:
        return None

rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for i,line in enumerate(open(f,errors='replace'),1):
        line=line.strip()
        if not line: continue
        try: d=json.loads(line)
        except Exception: continue
        d['_f']=f.split('/')[-1]; d['_ln']=i
        t = parse(d.get('_servidor_quando')) or parse(d.get('ambiente',{}).get('quando'))
        d['_t']=t
        rows.append(d)

print("TOTAL linhas parseadas:", len(rows))
print("janela: de", since.isoformat(), "até", NOW.isoformat())

def ua_of(d):
    return d.get('_ua') or d.get('ambiente',{}).get('ua') or ''

window = [r for r in rows if r['_t'] and r['_t']>=since]
print("linhas na janela de 3h:", len(window))

owners = [r for r in window if ('Macintosh' in ua_of(r)) or ('iPhone' in ua_of(r))]
print("linhas do dono na janela:", len(owners))

by=defaultdict(list)
for r in owners: by[r.get('sessao','?')].append(r)

print("\n=== SESSÕES DO DONO ===")
for s,ev in sorted(by.items(), key=lambda kv: min(x['_t'] for x in kv[1])):
    ev.sort(key=lambda x:x['_t'])
    t0,t1=ev[0]['_t'],ev[-1]['_t']
    print(f"\n--- sessao={s}  batidas={len(ev)}  {t0.isoformat()} -> {t1.isoformat()}  dur={(t1-t0).total_seconds():.0f}s")
    uas=set(ua_of(x) for x in ev)
    for u in uas: print("   UA:", u[:120])
    # gaps
    gaps=[]
    for a,b in zip(ev,ev[1:]):
        g=(b['_t']-a['_t']).total_seconds()
        if g>4: gaps.append((g, (a['_t']-t0).total_seconds(), a['_t'].isoformat(), b['_t'].isoformat(), a.get('tipo'), b.get('tipo')))
    print("   GAPS>4s:", len(gaps))
    for g in gaps[:10]: print(f"      {g[0]:.1f}s  do segundo {g[1]:.0f}  ({g[2]} -> {g[3]})  [{g[4]} -> {g[5]}]")
    tipos=defaultdict(int)
    for x in ev: tipos[x.get('tipo')]+=1
    print("   tipos:", dict(tipos))
    # scripts/globais lines
    for x in ev:
        for l in (x.get('linhas') or []):
            if isinstance(l,str) and ('[scripts]' in l or '[globais]' in l):
                print("   >", x['_t'].strftime('%H:%M:%S'), l[:300])
