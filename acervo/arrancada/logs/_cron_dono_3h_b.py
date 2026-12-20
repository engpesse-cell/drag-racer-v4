import json, glob, datetime, collections

rows = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if ln:
            try: rows.append(json.loads(ln))
            except: pass

last = max(datetime.datetime.fromisoformat(r['_servidor_quando']) for r in rows if r.get('_servidor_quando'))
corte = last - datetime.timedelta(hours=3)
def dt(r): return datetime.datetime.fromisoformat(r['_servidor_quando'])
def dono(r):
    ua=(r.get('_ua') or '') + ' ' + ((r.get('ambiente') or {}).get('ua') or '')
    return 'Macintosh' in ua or 'iPhone' in ua

d3=[r for r in rows if dono(r) and dt(r)>=corte]
# agrupar em ordem
by=collections.OrderedDict()
for r in d3:
    by.setdefault(r['sessao'],[]).append(r)

print('=== tipos por sessao ===')
for s,rs in by.items():
    tipos=collections.Counter(x['tipo'] for x in rs)
    print(s, len(rs), dt(rs[0]).strftime('%H:%M:%S'), '->', dt(rs[-1]).strftime('%H:%M:%S'), dict(tipos),
          '| ua:', ('iPhone' if 'iPhone' in (rs[0].get('_ua') or '') else 'Mac'))

print('\n=== aberturas (ambiente keys + build) ===')
seen=set()
for r in d3:
    if r['tipo'].startswith('abertura'):
        print(r['sessao'], r['tipo'], json.dumps(r.get('ambiente'), ensure_ascii=False)[:600])

print('\n=== linhas contendo build/versao/versão/hash ===')
for r in d3:
    for L in (r.get('linhas') or []):
        if any(k in L.lower() for k in ('build','vers','hash','commit')):
            print(r['sessao'], '|', L[:300])
