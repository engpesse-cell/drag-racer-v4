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

# eventos antes/depois dos buracos da sessao longa
s = 'smwk1ho0afrzlx'
rs = [r for r in rows if r.get('sessao') == s and 'Macintosh' in (r.get('_ua') or '')]
beats = [r for r in rs if r.get('tipo') == 'batida']
prev = None
for r in beats:
    if prev is not None:
        dt = (ts(r['_servidor_quando']) - ts(prev['_servidor_quando'])).total_seconds()
        if dt > 4.0:
            print('--- BURACO %.2fs  (de ms=%s para ms=%s)' % (dt, prev.get('ms_desde_abertura'), r.get('ms_desde_abertura')))
            print('  ANTES (ultimas 3 linhas do registro anterior):')
            for x in (prev.get('linhas') or [])[-3:]:
                print('    ', x[:260])
            print('  DEPOIS (primeiras 3 linhas do novo registro):')
            for x in (r.get('linhas') or [])[:3]:
                print('    ', x[:260])
    prev = r
