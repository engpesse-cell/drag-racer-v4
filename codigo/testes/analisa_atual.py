import json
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

alvo = 'smwk20ls0fih51'
rs = [r for r in rows if r.get('sessao') == alvo]
print('registros:', len(rs), 'ua macro:', 'Macintosh' in (rs[0].get('_ua') or ''))
prev = None
for r in rs:
    dt = ''
    if prev is not None:
        dt = '%.1f' % (ts(r['_servidor_quando']) - prev).total_seconds()
    prev = ts(r['_servidor_quando'])
    print('', r['_servidor_quando'][11:23], r.get('tipo'), 'ms=%s' % r.get('ms_desde_abertura'),
          'linhas=%d' % len(r.get('linhas') or []), 'dt=%s' % dt)
    if r.get('tipo') != 'batida':
        amb = r.get('ambiente') or {}
        print('    ambiente:', {k: amb.get(k) for k in ('quando', 'url', 'plataforma', 'tela', 'dpr', 'idioma')})

print('--- linhas do ultimo registro ---')
for x in (rs[-1].get('linhas') or []):
    print('   ', x[:320])
