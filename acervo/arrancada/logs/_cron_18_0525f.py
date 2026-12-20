import json, glob, datetime, collections, re

rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for line in open(f, encoding='utf-8', errors='replace'):
        line=line.strip()
        if not line: continue
        try: d=json.loads(line)
        except: continue
        rows.append(d)
def ua(r): return (r.get('_ua') or (r.get('ambiente') or {}).get('ua') or '')
def ts(r):
    t=r.get('_servidor_quando') or (r.get('ambiente') or {}).get('quando')
    try: return datetime.datetime.fromisoformat(t.replace('Z','+00:00'))
    except: return None
def lin(r): return r.get('linhas') or []

own=[r for r in rows if ('Macintosh' in ua(r) or 'iPhone' in ua(r))]
sess=collections.defaultdict(list)
for r in own:
    if ts(r): sess[r.get('sessao')].append(r)

print("=== sessoes dono: duracao e se passaram do login (ultimas 25) ===")
items=sorted(sess.items(), key=lambda kv: min(ts(r) for r in kv[1]))[-25:]
for s,evs in items:
    evs.sort(key=lambda r: ts(r))
    t0,t1=ts(evs[0]),ts(evs[-1])
    todas=[str(L) for r in evs for L in lin(r)]
    telas=[re.sub(r'.*\[tela\] ','',L) for L in todas if '[tela]' in L]
    cliques=[L for L in todas if '[clique]' in L or '[toque]' in L]
    erros=[L for L in todas if '[erro]' in L or 'error' in L.lower()]
    plat=(evs[0].get('ambiente') or {}).get('plataforma')
    print(f"{s} {t0.strftime('%d/%m %H:%M:%S')} dur={ (t1-t0).total_seconds():7.1f}s p={plat:12s} telas={telas[:4]} clq={len(cliques)} err={len(erros)} nlin={len(evs)}")
