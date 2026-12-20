import json, datetime as dt, collections

LOG = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
NOW = dt.datetime.now(dt.timezone.utc)
CUT = NOW - dt.timedelta(hours=3)
BR = dt.timezone(dt.timedelta(hours=-3))  # Brasilia

def parse(ts):
    return dt.datetime.fromisoformat(ts.replace('Z', '+00:00'))

rows = []
for ln in open(LOG, encoding='utf-8', errors='replace'):
    ln = ln.strip()
    if not ln:
        continue
    try:
        d = json.loads(ln)
    except Exception:
        continue
    ua = d.get('_ua') or (d.get('ambiente') or {}).get('ua') or ''
    if 'Macintosh' not in ua and 'iPhone' not in ua:
        continue
    try:
        d['_t'] = parse(d['_servidor_quando'])
    except Exception:
        continue
    rows.append(d)

rows.sort(key=lambda r: r['_t'])

def hhmm(t):
    return t.astimezone(BR).strftime('%H:%M:%S')

# build atual (real)
atual = json.load(open('/root/arrancada/versoes.json'))
print('### versoes.json ATUAL (arquivo no disco)')
print('    gerado:', atual['gerado'], '| arquivos:', len(atual['arquivos']))

# agrupa sessoes reais: descarta "sem-id" (probe sem sessao)
sessoes = collections.OrderedDict()
for r in rows:
    if r.get('sessao') in (None, 'sem-id'):
        continue
    sessoes.setdefault(r['sessao'], []).append(r)

print('\n### SESSOES DO DONO (Macintosh/iPhone) nas ultimas 3h')
print('    janela: %s -> %s (Brasilia)' % (hhmm(CUT), hhmm(NOW)))
print('    total sessoes:', len(sessoes), '| linhas sem-id (probe):',
      sum(1 for r in rows if r.get('sessao') in (None, 'sem-id')))

for sid, rs in sessoes.items():
    if rs[-1]['_t'] < CUT:
        continue
    a, b = rs[0], rs[-1]
    dur = (b['_t'] - a['_t']).total_seconds()
    amb = a.get('ambiente') or {}
    print('\n' + '=' * 72)
    print('SESSAO', sid, '|', hhmm(a['_t']), '->', hhmm(b['_t']),
          '| dur', round(dur, 1), 's | batidas', len(rs))
    print('  UA:', 'Safari 27.2' if '27.2' in a['_ua'] else ('Safari 18.5' if '18.5' in a['_ua'] else a['_ua'][:60]))
    print('  tela:', amb.get('tela'), '| plataforma:', amb.get('plataforma'),
          '| dpr:', amb.get('dpr'), '| url:', amb.get('url'))
    print('  1a batida ms_desde_abertura:', a.get('ms_desde_abertura'),
          '| ultima:', b.get('ms_desde_abertura'))

    # gaps
    beats = [r for r in rs if r.get('tipo') == 'batida' and r.get('ms_desde_abertura')]
    gaps = []
    for i in range(1, len(beats)):
        g = (beats[i]['_t'] - beats[i-1]['_t']).total_seconds()
        if g > 4:
            gaps.append((beats[i-1]['ms_desde_abertura'], beats[i]['ms_desde_abertura'], round(g, 1)))
    print('  GAPS>4s:', len(gaps) if gaps else 'NENHUM')
    for g in gaps:
        print('     travou %.1fs  (s=%d -> s=%d, %s -> %s)' % (
            g[2], round(g[0]/1000), round(g[1]/1000), hhmm(beats[0]['_t']), ''))

    # scripts/globais distintos com primeira e ultima ocorrencia
    sc = collections.OrderedDict()
    gl = collections.OrderedDict()
    builds = collections.OrderedDict()
    for r in rs:
        for l in (r.get('linhas') or []):
            key = l.split('] ', 1)[-1]
            if '[scripts]' in l:
                sc.setdefault(key, [r['_t'], r['_t'], 0])[1] = r['_t']
                sc[key][2] += 1
            elif '[globais]' in l:
                gl.setdefault(key, [r['_t'], r['_t'], 0])[1] = r['_t']
                gl[key][2] += 1
            elif '[build]' in l:
                builds.setdefault(key, [r['_t'], 0])
                builds[key][1] += 1
    print('  [scripts] distintos:')
    for k, v in sc.items():
        print('     %dx  %s   (1a %s, ult %s)' % (v[2], k, hhmm(v[0]), hhmm(v[1])))
    print('  [globais] distintos:')
    for k, v in gl.items():
        print('     %dx  %s   (1a %s, ult %s)' % (v[2], k, hhmm(v[0]), hhmm(v[1])))
    print('  [build] reportado:')
    for k, v in builds.items():
        print('     %dx  %s   (1a %s)' % (v[1], k[:260], hhmm(v[0])))
        try:
            rep = json.loads(k)
            print('     -> diff vs versoes.json atual:')
            dif = []
            for f, h in rep['arquivos'].items():
                cur = atual['arquivos'].get(f)
                if cur != h:
                    dif.append('%s reportado=%s atual=%s' % (f, h, cur))
            for f in atual['arquivos']:
                if f not in rep['arquivos']:
                    dif.append('%s FALTANDO no reportado' % f)
            if dif:
                for d in dif:
                    print('        *', d)
            else:
                print('        identico ao atual')
        except Exception as e:
            print('     (nao parseavel)', e)

    # eventos (sem scripts/globais/build)
    ev = []
    for r in rs:
        for l in (r.get('linhas') or []):
            if '[scripts]' in l or '[globais]' in l or '[build]' in l:
                continue
            ev.append((r['_t'], r.get('ms_desde_abertura'), l))
    print('  ULTIMOS 5 EVENTOS:')
    for e in ev[-5:]:
        print('     %s ms=%s | %s' % (hhmm(e[0]), e[1], e[2][:230]))
    if not ev:
        print('     (nenhum evento registrado)')
    # contagem de tipos de evento
    c = collections.Counter()
    for e in ev:
        for tag in ('[click]', '[pointerdown]', '[tela]', '[erro]', '[init]', '[tempo]', '[inicio]', '[som]'):
            if tag in e[2]:
                c[tag] += 1
    print('  tipos de evento:', dict(c))
