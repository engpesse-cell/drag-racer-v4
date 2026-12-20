import json, collections
from datetime import datetime

rows = []
for l in open('/root/arrancada/logs/acessos-2026-11-17.jsonl'):
    l = l.strip()
    if not l:
        continue
    try:
        rows.append(json.loads(l))
    except Exception:
        pass

def ts(s):
    return datetime.fromisoformat(s)

# --- as 6 linhas 'sem-id' do dono
print('=== SEM-ID (dono) ===')
for r in rows:
    if r.get('sessao') == 'sem-id' and 'Macintosh' in (r.get('_ua') or ''):
        print(r['_servidor_quando'], r.get('tipo'), r.get('motivo'), 'ms=', r.get('ms_desde_abertura'),
              'amb.q=', (r.get('ambiente') or {}).get('quando'), 'url=', (r.get('ambiente') or {}).get('url'),
              'tela=', (r.get('ambiente') or {}).get('tela'), 'linhas=', len(r.get('linhas') or []))
        for x in (r.get('linhas') or []):
            print('      ', x[:200])

owner = [r for r in rows if 'Macintosh' in (r.get('_ua') or '') or 'iPhone' in (r.get('_ua') or '')]
sess = collections.OrderedDict()
for r in owner:
    sess.setdefault(r.get('sessao'), []).append(r)

for s, rs in sess.items():
    if s == 'sem-id':
        continue
    beats = [r for r in rs if r.get('tipo') == 'batida']
    if not beats:
        continue
    print('=' * 78)
    print('SESSAO', s)
    abertura = next((r for r in rs if r.get('tipo') == 'abertura-principal'), None)
    ab_cli = (abertura or {}).get('ambiente', {}).get('quando')
    ab_srv = (abertura or beats[0])['_servidor_quando']
    first, last = beats[0], beats[-1]
    print('  abertura_cli_iso =', ab_cli)
    print('  abertura_srv     =', ab_srv)
    print('  primeira_batida  =', first['_servidor_quando'], 'ms_desde_abertura=', first.get('ms_desde_abertura'))
    print('  ultima_batida    =', last['_servidor_quando'], 'ms_desde_abertura=', last.get('ms_desde_abertura'))
    # janela real entre 1a e ultima batida (relogio servidor)
    dur_srv = (ts(last['_servidor_quando']) - ts(first['_servidor_quando'])).total_seconds()
    print('  duracao_srv_s    = %.1f' % dur_srv)
    if last.get('ms_desde_abertura') is not None and first.get('ms_desde_abertura') is not None:
        print('  duracao_ms_desde_abertura = %.1f s' % ((last['ms_desde_abertura'] - first['ms_desde_abertura']) / 1000.0))
    print('  n_batidas =', len(beats), 'enviados_ultimo =', last.get('enviados'))
    # buracos
    gaps = []
    prev = None
    for r in beats:
        if prev is not None:
            dt = (ts(r['_servidor_quando']) - ts(prev['_servidor_quando'])).total_seconds()
            gaps.append((prev.get('ms_desde_abertura'), r.get('ms_desde_abertura'), dt))
        prev = r
    big = [g for g in gaps if g[2] > 4.0]
    print('  buracos>4s =', len(big))
    for g in big:
        print('     buraco %.2fs entre ms=%s e ms=%s' % (g[2], g[0], g[1]))
    # ultimos 5 eventos (linhas dos ultimos registros)
    ev = []
    for r in rs:
        for x in (r.get('linhas') or []):
            ev.append((r['_servidor_quando'], r.get('ms_desde_abertura'), x))
    print('  ULTIMOS EVENTOS:')
    for e in ev[-5:]:
        print('    [%s ms=%s] %s' % (e[0][11:23], e[1], e[2][:300]))
