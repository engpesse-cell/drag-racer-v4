import json, datetime, collections

PATH = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
rows = []
for ln, line in enumerate(open(PATH), 1):
    line = line.strip()
    if not line:
        continue
    try:
        d = json.loads(line)
    except Exception:
        continue
    if not d.get('_servidor_quando'):
        continue
    d['_t'] = datetime.datetime.fromisoformat(d['_servidor_quando'])
    d['_ln'] = ln
    rows.append(d)

own = [d for d in rows if 'Macintosh' in (d.get('_ua') or '') or 'iPhone' in (d.get('_ua') or '')]
sess = collections.OrderedDict()
for d in own:
    sess.setdefault(d.get('sessao'), []).append(d)

# session 03:27 (just outside window)
print('=== sessao smwk4srkr45mye (03:27) ===')
ev = sorted(sess['smwk4srkr45mye'], key=lambda x: x['_t'])
t0 = ev[0]['_t']
for d in ev:
    print('#' + str(d['_ln']), d['_t'].strftime('%H:%M:%S.%f')[:-3], '+%.2fs' % (d['_t'] - t0).total_seconds(),
          d.get('tipo'), 'ms=%s' % d.get('ms_desde_abertura'), 'linhas=%d' % len(d.get('linhas') or []))
    for L in (d.get('linhas') or [])[:8]:
        print('     >', str(L)[:220])
    print()
print('AMBIENTE:', json.dumps(ev[0].get('ambiente'), ensure_ascii=False))

# exact build comparison for the 04:09 session
print('\n=== BUILD: reportado pela sessao 04:09:52 vs /root/arrancada/versoes.json ===')
ev2 = sorted(sess['smwk6bp5grps64'], key=lambda x: x['_t'])
rep = None
for L in (ev2[-1].get('linhas') or []):
    if '[build]' in str(L):
        rep = json.loads(str(L).split('[build]', 1)[1].strip())
print('reported gerado:', rep['gerado'])
v = json.load(open('/root/arrancada/versoes.json'))
print('versoes.json gerado:', v['gerado'])
ra, va = rep['arquivos'], v['arquivos']
diff = [(k, ra.get(k), va.get(k)) for k in sorted(set(ra) | set(va)) if ra.get(k) != va.get(k)]
print('arquivos: reportado=%d  versoes.json=%d  diferencas=%d' % (len(ra), len(va), len(diff)))
print(diff if diff else 'IDENTICOS')
