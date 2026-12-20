import json
from datetime import datetime
rows = json.load(open('/tmp/dono_rows.json'))
for r in rows:
    r['_t'] = datetime.fromisoformat(r['_t'])
by = {}
for r in rows:
    by.setdefault(r['sessao'], []).append(r)

for s in ['smwku4v7igqfle', 'smwkv5jtjwvbvx']:
    rs = sorted(by[s], key=lambda x: x['_t'])
    bats = [x for x in rs if x.get('tipo') == 'batida']
    print('==', s)
    prev = None
    for b in bats:
        dt = (b['_t'] - prev['_t']).total_seconds() if prev else 0
        ms = b.get('ms_desde_abertura') or 0
        mark = '  <<< GAP' if dt > 4 else ''
        ls = b.get('linhas') or []
        print(f"  {b['_t'].strftime('%H:%M:%S')} +{ms/1000:7.1f}s  dt={dt:6.1f}s nlin={len(ls):2d}{mark}  {ls[-1][:110] if ls else ''}")
        prev = b
    print()
