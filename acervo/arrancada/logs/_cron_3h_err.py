import json, re
from datetime import datetime
rows = json.load(open('/tmp/dono_rows.json'))
for r in rows:
    r['_t'] = datetime.fromisoformat(r['_t'])
by = {}
for r in rows:
    by.setdefault(r['sessao'], []).append(r)

for s in sorted(by):
    if s == 'sem-id':
        continue
    rs = sorted(by[s], key=lambda x: x['_t'])
    if rs[-1]['_t'].hour < 13:
        continue
    allv = []
    for r in rs:
        allv += (r.get('linhas') or [])
    tasks = []
    for l in allv:
        m = re.search(r'\[TRAVA\] tarefa longa de (\d+)ms', l)
        if m:
            tasks.append(int(m.group(1)))
    con = [l for l in allv if 'console.' in l]
    carro = [l for l in con if 'carro falhou' in l]
    three = [l for l in con if 'Three' in l]
    outro = [l for l in con if 'carro falhou' not in l and 'Three' not in l]
    print(f'{s}: longtasks={len(tasks)} max={max(tasks) if tasks else 0}ms '
          f'soma={sum(tasks)/1000:.0f}s | console={len(con)} carro_falhou={len(carro)} three_warn={len(three)} outro={len(outro)}')
    seen = set()
    for l in outro[-6:]:
        k = l[:120]
        if k not in seen:
            seen.add(k)
            print('     C|', l[:170])
