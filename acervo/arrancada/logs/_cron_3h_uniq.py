import json, re
from datetime import datetime
rows = json.load(open('/tmp/dono_rows.json'))
for r in rows:
    r['_t'] = datetime.fromisoformat(r['_t'])
by = {}
for r in rows:
    by.setdefault(r['sessao'], []).append(r)

sel = ['smwkr3cinn8yfm', 'smwkr5ohkrffe1', 'smwkr5xzd1uwek', 'smwkr7lobmstbu',
       'smwks7io1hh5p7', 'smwku4v7igqfle', 'smwkuj08uj8lhl', 'smwkujhm4esyui',
       'smwkujtdooydlf', 'smwkum6t7x6k5v', 'smwkumq5v73zrx', 'smwkun7tv5lw6l',
       'smwkv5jtjwvbvx', 'smwkx8y0262x9s']
for s in sel:
    rs = sorted(by[s], key=lambda x: x['_t'])
    uniq = []
    seen = set()
    for r in rs:
        for l in (r.get('linhas') or []):
            if l not in seen:
                seen.add(l)
                uniq.append(l)
    tasks = [int(re.search(r'de (\d+)ms', l).group(1)) for l in uniq if '[TRAVA]' in l]
    cliques = [l for l in uniq if '[click]' in l]
    telas = [l for l in uniq if '[tela]' in l]
    con = [l for l in uniq if 'console.' in l]
    print(f'{s}: unicas={len(uniq)} cliques={len(cliques)} telas={len(telas)} longtasks_unicas={len(tasks)}'
          f' max_task={max(tasks) if tasks else 0}ms soma={sum(tasks)/1000:.1f}s console={len(con)}')
