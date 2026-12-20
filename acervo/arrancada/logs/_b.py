import json
cur = json.load(open('/root/arrancada/versoes.json'))['arquivos']
seen = {}
for l in open('/root/arrancada/logs/acessos-2026-11-17.jsonl'):
    l = l.strip()
    if not l:
        continue
    d = json.loads(l)
    if d['sessao'] not in ('smwk4srkr45mye', 'smwk6bp5grps64'):
        continue
    for x in (d.get('linhas') or []):
        if '[build]' in x:
            seen[d['sessao']] = json.loads(x.split('[build]', 1)[1].strip())
            continue
for s, b in seen.items():
    print('SESSAO', s, '| reportado gerado=', b['gerado'], '| n=', len(b['arquivos']))
    d = {k: (b['arquivos'].get(k), cur.get(k)) for k in set(b['arquivos']) | set(cur)
         if b['arquivos'].get(k) != cur.get(k)}
    print('  divergentes vs versoes.json atual:', d if d else 'NENHUM (identico)')
    print('  reportado:', json.dumps(b['arquivos']))
