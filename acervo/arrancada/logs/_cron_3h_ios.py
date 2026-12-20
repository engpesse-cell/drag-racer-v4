import json
from datetime import datetime
rows = json.load(open('/tmp/dono_rows.json'))
for r in rows:
    r['_t'] = datetime.fromisoformat(r['_t'])
by = {}
for r in rows:
    by.setdefault(r['sessao'], []).append(r)

def show(s, n=6, skip_trava=True):
    rs = sorted(by[s], key=lambda x: x['_t'])
    allv = []
    for r in rs:
        for l in (r.get('linhas') or []):
            allv.append(l)
    ev = [l for l in allv if ('[click]' in l or '[tela]' in l or '[pointerdown]' in l or '[console' in l or '[erro' in l)]
    travas = [l for l in allv if '[TRAVA]' in l]
    print('=====', s, 'eventos=', len(ev), 'travas=', len(travas))
    for l in ev[-n:]:
        print('   ', l[:200])
    if travas:
        import re
        vals = [int(m.group(1)) for l in travas for m in [re.search(r'(\d+)ms', l)] if m]
        if vals:
            print(f'    TRAVA: n={len(vals)} max={max(vals)}ms soma={sum(vals)/1000:.1f}s')
        print('    ultimas travas:', travas[-3:])
    print()

for s in ['smwkr5ohkrffe1', 'smwkr7lobmstbu', 'smwkx8y0262x9s']:
    show(s)
