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
            try:
                t = datetime.datetime.fromisoformat(q)
            except Exception:
                continue
            if t.tzinfo is None:
                t = t.replace(tzinfo=datetime.timezone.utc)
            if t < CUT:
                continue
            d['_t'] = t
            d['_ua'] = ua
            recs.append(d)

print('janela: %s -> %s (UTC)' % (CUT.isoformat(), NOW.isoformat()))
print('batidas do dono na janela:', len(recs))
if not recs:
    print('SEM_SESSAO')
    raise SystemExit

por = collections.defaultdict(list)
sem = []
for d in recs:
    s = d.get('sessao')
    if not s or s == 'sem-id':
        sem.append(d)
    else:
        por[s].append(d)

print('sessoes com id:', len(por), ' batidas sem-id:', len(sem))


def gapscan(ts):
    out = []
    for a, b in zip(ts, ts[1:]):
        g = (b - a).total_seconds()
        if g > 4:
            out.append((a, b, g))
    return out


for s in sorted(por, key=lambda k: min(r['_t'] for r in por[k])):
    rs = sorted(por[s], key=lambda r: r['_t'])
    t0, t1 = rs[0]['_t'], rs[-1]['_t']
    dur = (t1 - t0).total_seconds()
    ua = rs[0]['_ua']
    dev = 'Mac' if 'Macintosh' in ua else 'iPhone'
    amb = {}
    for r in rs:
        if r.get('ambiente'):
            amb = r['ambiente']
    linhas = []
    for r in rs:
        for l in (r.get('linhas') or []):
            linhas.append(l)
    # gaps
    ts = [r['_t'] for r in rs]
    gs = gapscan(ts)
    print('\n' + '=' * 70)
    print('SESSAO %s | %s | tela=%s janela=%s dpr=%s toque=%s idioma=%s' % (
        s, dev, amb.get('tela'), amb.get('janela'), amb.get('dpr'), amb.get('toque'), amb.get('idioma')))
    print('abertura=%s  ultima=%s  dur=%.0fs  batidas=%d  url=%s' % (
        t0.isoformat(), t1.isoformat(), dur, len(rs), amb.get('url')))
    if gs:
        for a, b, g in gs:
            print('  BURACO %.1fs : %s -> %s (segundo %+.0f da sessao)' % (
                g, a.strftime('%H:%M:%S'), b.strftime('%H:%M:%S'), (a - t0).total_seconds()))
    else:
        print('  sem buraco >4s')
    sc = [l for l in linhas if '[scripts]' in l]
    gl = [l for l in linhas if '[globais]' in l]
    bd = [l for l in linhas if '[build]' in l]
    print('  scripts:')
    for l in sc:
        print('    ', l)
    print('  globais:')
    for l in gl:
        print('    ', l)
    print('  build reportado:')
    for l in bd:
        print('    ', l[:400])
    # eventos
    ev = [l for l in linhas if re.search(r'\[(toque|clique|tela|btn|input|tecla|erro|error|trava|fps|render|garagem|jogo)\]', l)]
    print('  eventos (%d) ultimos 8:' % len(ev))
    for l in ev[-8:]:
        print('    ', l[:220])
    print('  ultimas linhas cruas (%d no total):' % len(linhas))
    for l in linhas[-6:]:
        print('     >', l[:220])

if sem:
    print('\n' + '#' * 70)
    print('BATIDAS SEM SESSAO-ID: %d' % len(sem))
    print('  primeira', min(r['_t'] for r in sem).isoformat(), 'ultima', max(r['_t'] for r in sem).isoformat())
    for r in sem[:6]:
        print('   ', r['_t'].strftime('%H:%M:%S'), r.get('tipo'), r.get('motivo'), (r.get('linhas') or [])[:3])
