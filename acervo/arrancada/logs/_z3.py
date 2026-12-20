import json, datetime, collections, hashlib, os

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
    ts = d.get('_servidor_quando')
    if not ts:
        continue
    d['_t'] = datetime.datetime.fromisoformat(ts)
    d['_ln'] = ln
    rows.append(d)

def owner(d):
    ua = d.get('_ua') or ''
    return 'Macintosh' in ua or 'iPhone' in ua

own = [d for d in rows if owner(d)]
sess = collections.OrderedDict()
for d in own:
    sess.setdefault(d.get('sessao'), []).append(d)

def detail(sid):
    ev = sorted(sess[sid], key=lambda x: x['_t'])
    print('\n########## %s  n=%d' % (sid, len(ev)))
    t0 = ev[0]['_t']
    ambiente = None
    for d in ev:
        off = (d['_t'] - t0).total_seconds()
        print('#' + str(d['_ln']), d['_t'].strftime('%H:%M:%S.%f')[:-3], '+%.2fs' % off,
              d.get('tipo'), 'motivo=%s' % d.get('motivo'),
              'ms_cliente=%s' % d.get('ms_desde_abertura'), 'enviados=%s' % d.get('enviados'),
              'linhas=%d' % len(d.get('linhas') or []))
        if d.get('ambiente') and ambiente is None and d['ambiente']:
            ambiente = d['ambiente']
    print('AMBIENTE da 1a batida:', json.dumps(ambiente, ensure_ascii=False))
    # gaps
    print('--- GAPS entre batidas de servidor ---')
    prev = None
    for d in ev:
        if prev is not None:
            g = (d['_t'] - prev['_t']).total_seconds()
            flag = '  <<<< BURACO >4s' if g > 4 else ''
            print('  %.2fs  (%s -> %s)%s' % (g, prev['_t'].strftime('%H:%M:%S'), d['_t'].strftime('%H:%M:%S'), flag))
        prev = d
    # last 5 event lines
    print('--- ULTIMAS 5 linhas de evento (nao-init/tela/scripts) da ultima batida ---')
    lins = ev[-1].get('linhas') or []
    for L in lins:
        print('   *', L)
    return ev

for sid in sess:
    if sid == 'sem-id':
        continue
    if sess[sid][0]['_t'] >= datetime.datetime(2026, 11, 17, 3, 37, 54, tzinfo=datetime.timezone.utc):
        detail(sid)

# any beat after last owner beat, from anyone?
last = max(d['_t'] for d in own)
after = [d for d in rows if d['_t'] > last]
print('\n=== batidas de QUALQUER UA depois da ultima do dono (%s) ===' % last.strftime('%H:%M:%S'))
print('total:', len(after))
c = collections.Counter((d.get('_ua') or '')[:40] for d in after)
for k, v in c.most_common():
    print(' ', v, '|', k)
if after:
    print('primeira depois:', after[0]['_t'].strftime('%H:%M:%S'), after[0].get('sessao'))
    print('ultima do arquivo:', after[-1]['_t'].strftime('%H:%M:%S'), after[-1].get('sessao'), after[-1].get('_ua')[:40])

# full build line reported
print('\n=== [build] reportado (linha completa do ultimo beat com build) ===')
for d in sorted(own, key=lambda x: x['_t'], reverse=True):
    for L in (d.get('linhas') or []):
        if '[build]' in str(L):
            print(d['_t'].strftime('%H:%M:%S'), d.get('sessao'))
            print(str(L))
            break
    else:
        continue
    break

# compare with versoes.json
v = json.load(open('/root/arrancada/versoes.json'))
print('\n=== versoes.json atual ===')
print('gerado', v.get('gerado'))
rep = None
for d in own:
    for L in (d.get('linhas') or []):
        if '[build]' in str(L):
            try:
                rep = json.loads(str(L).split('[build]', 1)[1].strip())
            except Exception as e:
                print('parse err', e)
            break
    if rep:
        break
if rep:
    print('reported gerado', rep.get('gerado'))
    ra, va = rep.get('arquivos', {}), v.get('arquivos', {})
    diff = [(k, ra.get(k), va.get(k)) for k in sorted(set(ra) | set(va)) if ra.get(k) != va.get(k)]
    print('arquivos reportados:', len(ra), 'arquivos no versoes.json:', len(va))
    if not diff:
        print('IDENTICOS: build servido == versoes.json')
    else:
        print('DIFERENCAS:', diff)

# on-disk mtimes vs versoes gerado
print('\n=== mtime dos arquivos principais vs versoes.gerado ===')
for f in ['index.html', 'jogo.js', 'hub.js', 'carrega-jogo.js', 'log.js', 'log-worker.js']:
    p = '/root/arrancada/' + f
    print(' %-18s %s' % (f, datetime.datetime.fromtimestamp(os.path.getmtime(p)).isoformat()))
