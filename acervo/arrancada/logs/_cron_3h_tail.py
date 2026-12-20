import json
from datetime import datetime
rows = json.load(open('/tmp/dono_rows.json'))
for r in rows:
    r['_t'] = datetime.fromisoformat(r['_t'])
by = {}
for r in rows:
    by.setdefault(r['sessao'], []).append(r)

for s in ['smwkr5xzd1uwek', 'smwkv5jtjwvbvx', 'smwkun7tv5lw6l', 'smwkx8y0262x9s',
          'smwku4v7igqfle', 'smwkr3cinn8yfm', 'smwkujtdooydlf', 'smwkr5ohkrffe1']:
    rs = sorted(by[s], key=lambda x: x['_t'])
    print('==', s, 'n=', len(rs))
    for r in rs[-4:]:
        print('   fim', r['_t'].strftime('%H:%M:%S'), r.get('tipo'), r.get('motivo'),
              'ms=', r.get('ms_desde_abertura'), 'linhas=', len(r.get('linhas') or []))
    for r in rs[:2]:
        print('   ini', r['_t'].strftime('%H:%M:%S'), r.get('tipo'), r.get('motivo'), 'ms=', r.get('ms_desde_abertura'))

print('== sem-id amostras (UA dono?)')
sn = [r for r in rows if r['sessao'] == 'sem-id']
print('n=', len(sn))
for r in sn[:4]:
    print('  ', r['_t'].strftime('%H:%M:%S'), r.get('tipo'), r.get('motivo'),
          (r.get('_ua') or '')[:55], '| ref=', r.get('_referer'))
macs = [r for r in sn if 'Macintosh' in (r.get('_ua') or '')]
print('sem-id com UA Mac:', len(macs))
for r in macs[-4:]:
    print('  ', r['_t'].strftime('%H:%M:%S'), r.get('tipo'), r.get('motivo'),
          'linhas=', len(r.get('linhas') or []), '| ref=', r.get('_referer'))
