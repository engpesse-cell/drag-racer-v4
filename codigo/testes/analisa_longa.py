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

s = 'smwk1ho0afrzlx'
rs = [r for r in rows if r.get('sessao') == s and 'Macintosh' in (r.get('_ua') or '')]
beats = [r for r in rs if r.get('tipo') == 'batida']
print('n beats', len(beats))
prev_time = None
for i, r in enumerate(beats):
    ls = r.get('linhas') or []
    dt = ''
    if prev_time is not None:
        dt = '%.1f' % (ts(r['_servidor_quando']) - prev_time).total_seconds()
    prev_time = ts(r['_servidor_quando'])
    print(i, r['_servidor_quando'][11:23], 'ms=%s' % r.get('ms_desde_abertura'), 'env=%s' % r.get('enviados'),
          'linhas=%d' % len(ls), 'dt=%s' % dt, '| last:', (ls[-1][:110] if ls else '-'))
