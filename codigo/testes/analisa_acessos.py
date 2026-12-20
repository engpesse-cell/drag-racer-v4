import json, collections, sys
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

owner = [r for r in rows if 'Macintosh' in (r.get('_ua') or '') or 'iPhone' in (r.get('_ua') or '')]
sess = collections.OrderedDict()
for r in owner:
    sess.setdefault(r.get('sessao'), []).append(r)

for s, rs in sess.items():
    print('#' * 78)
    print('SESSAO', s, '| rows', len(rs))
    ab = [r for r in rs if r.get('tipo') == 'abertura-principal']
    print('aberturas-principais:', len(ab))
    for a in ab:
        amb = a.get('ambiente') or {}
        print('   ABERTURA srv=', a['_servidor_quando'], 'cli=', amb.get('quando'),
              'tela=', amb.get('tela'), 'dpr=', amb.get('dpr'), 'mem=', amb.get('memoria'))
    seen = set()
    for r in rs:
        for x in (r.get('linhas') or []):
            if '[scripts]' in x or '[globais]' in x or '[build]' in x:
                key = x[:60]
                if key in seen:
                    continue
                seen.add(key)
                print('   >>', r['_servidor_quando'], r.get('tipo'), 'ms=', r.get('ms_desde_abertura'))
                print('      ', x[:900])
