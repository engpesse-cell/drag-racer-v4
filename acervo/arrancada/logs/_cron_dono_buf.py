import json, glob, datetime, collections
rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if ln:
            try: rows.append(json.loads(ln))
            except: pass
def dt(r): return datetime.datetime.fromisoformat(r['_servidor_quando'])
for s in ('smwkr5xzd1uwek','smwkv5jtjwvbvx','smwkun7tv5lw6l'):
    rs=[r for r in rows if r.get('sessao')==s]
    rs.sort(key=dt)
    print('\n=====',s,'batidas',len(rs))
    for r in rs[-4:]:
        L=r.get('linhas') or []
        print(' beat', dt(r).strftime('%H:%M:%S'), 'ms',r.get('ms_desde_abertura'),'n_linhas',len(L))
        for x in L[:3]: print('    IN ',x[:120])
        for x in L[-3:]: print('    OUT',x[:120])
