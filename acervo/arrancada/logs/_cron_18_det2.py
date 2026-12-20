import json, datetime, collections, re, os

CUT = datetime.datetime(2026, 11, 17, 22, 39, 0, tzinfo=datetime.timezone.utc)
NOW = datetime.datetime.now(datetime.timezone.utc)
FILES = ['/root/arrancada/logs/acessos-2026-11-17.jsonl', '/root/arrancada/logs/acessos-2026-11-18.jsonl']

recs = []
for fn in FILES:
    if not os.path.exists(fn):
        continue
    with open(fn, errors='replace') as f:
        for line in f:
            if 'Macintosh' not in line and 'iPhone' not in line:
                continue
            try:
                d = json.loads(line)
            except Exception:
                continue
            ua = d.get('_ua') or (d.get('ambiente') or {}).get('ua') or ''
            if 'Macintosh' not in ua and 'iPhone' not in ua:
                continue
            q = d.get('_servidor_quando')
            if not q:
                continue
            t = datetime.datetime.fromisoformat(q)
            if t.tzinfo is None:
                t = t.replace(tzinfo=datetime.timezone.utc)
            if t < CUT:
                continue
            d['_t'] = t
            recs.append(d)

por = collections.defaultdict(list)
for d in recs:
    s = d.get('sessao')
    if s and s != 'sem-id':
        por[s].append(d)

atual = json.load(open('/root/arrancada/versoes.json'))

for s in sorted(por, key=lambda k: min(r['_t'] for r in por[k])):
    rs = sorted(por[s], key=lambda r: r['_t'])
    t0 = rs[0]['_t']
    print('\n== %s  abertura %s UTC (%s Brasilia)  batidas=%d' % (
        s, t0.strftime('%Y-%m-%d %H:%M:%S'),
        (t0 - datetime.timedelta(hours=3)).strftime('%H:%M:%S'), len(rs)))
    print('   motivos:', dict(collections.Counter(r.get('motivo') for r in rs)))
    print('   tipos  :', dict(collections.Counter(r.get('tipo') for r in rs)))
    print('   ms_desde_abertura max:', max(r.get('ms_desde_abertura') or 0 for r in rs))
    print('   cadencias (s entre batidas):')
    ts = [r['_t'] for r in rs]
    cad = [round((b - a).total_seconds(), 2) for a, b in zip(ts, ts[1:])]
    print('     ', cad)
    # linhas unicas
    lin = []
    for r in rs:
        lin.extend(r.get('linhas') or [])
    uniq = list(dict.fromkeys(lin))
    print('   linhas unicas (%d de %d):' % (len(uniq), len(lin)))
    for l in uniq:
        print('     ', l[:300])
    # build
    bd = [l for l in uniq if '[build]' in l]
    if bd:
        j = json.loads(bd[0].split('[build]', 1)[1].strip())
        print('   build nav: gerado=%s' % j.get('gerado'))
        difs = []
        for k, v in j.get('arquivos', {}).items():
            av = atual['arquivos'].get(k)
            if av != v:
                difs.append('%s nav=%s atual=%s' % (k, v, av))
        for k in atual['arquivos']:
            if k not in j.get('arquivos', {}):
                difs.append('%s nav=AUSENTE atual=%s' % (k, atual['arquivos'][k]))
        print('   DIVERGENCIAS:', difs if difs else 'nenhuma (build identico ao atual)')
    # ultima batida completa
    print('   ULTIMA BATIDA:', rs[-1]['_t'].isoformat(), rs[-1].get('motivo'), 'ms=', rs[-1].get('ms_desde_abertura'))
