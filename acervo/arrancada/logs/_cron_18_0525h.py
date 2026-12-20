import json, glob
for f in sorted(glob.glob('/root/arrancada/logs/acessos-2026-11-18.jsonl')):
    for line in open(f, encoding='utf-8', errors='replace'):
        if 'Macintosh' not in line: continue
        d = json.loads(line)
        q = (d.get('_servidor_quando') or '')[:19]
        if q.startswith('2026-11-18T02:14') or q.startswith('2026-11-18T03:50'):
            a = d.get('ambiente') or {}
            print(q, d.get('sessao'), d.get('tipo'),
                  '| plat=', a.get('plataforma'), 'dpr=', a.get('dpr'),
                  'tela=', a.get('tela'), 'toque=', a.get('toque'),
                  'mem=', a.get('memoria'), 'url=', a.get('url'))
