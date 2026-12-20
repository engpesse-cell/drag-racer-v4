import json
from datetime import datetime
rows = json.load(open('/tmp/dono_rows.json'))
for r in rows:
    r['_t'] = datetime.fromisoformat(r['_t'])
by = {}
for r in rows:
    by.setdefault(r['sessao'], []).append(r)

for s in ['smwkr5xzd1uwek', 'smwkv5jtjwvbvx', 'smwku4v7igqfle', 'smwkun7tv5lw6l',
          'smwkr3cinn8yfm', 'smwkuj08uj8lhl', 'smwkujtdooydlf']:
    rs = sorted(by[s], key=lambda x: x['_t'])
    uniq = []
    seen = set()
    for r in rs:
        for l in (r.get('linhas') or []):
            if l not in seen:
                seen.add(l)
                uniq.append(l)
    print('=====', s, len(uniq))
    for l in uniq:
        print('   ', l[:175])
    print()
