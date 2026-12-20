import json
from datetime import datetime
rows = json.load(open('/tmp/dono_rows.json'))
for r in rows:
    r['_t'] = datetime.fromisoformat(r['_t'])
by = {}
for r in rows:
    by.setdefault(r['sessao'], []).append(r)

for s in ['smwkr5xzd1uwek', 'smwkv5jtjwvbvx', 'smwku4v7igqfle', 'smwkun7tv5lw6l', 'smwkr3cinn8yfm']:
    rs = sorted(by[s], key=lambda x: x['_t'])
    allv = []
    for r in rs:
        allv += (r.get('linhas') or [])
    print('==', s, 'linhas totais=', len(allv), 'unicas=', len(set(allv)))
    for tag in ['[scripts]', 'jogo.js', 'fisica.js', 'corrida-on', 'pista3d', 'THREE=', '[erro', 'ini3d', '3D']:
        c = sum(1 for l in allv if tag in l)
        print(f'   {tag:12s} {c}')
    telas = [l for l in allv if '[tela]' in l]
    seq = []
    for l in telas:
        k = l.split('abre(')[-1].rstrip(')') if 'abre(' in l else l.split('fecha')[0] + 'fecha'
        if not seq or seq[-1] != k:
            seq.append(k)
    print('   sequencia telas:', ' > '.join(seq[:20]))
