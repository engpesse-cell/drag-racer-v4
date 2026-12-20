import json, hashlib, os

vj = json.load(open('/root/arrancada/versoes.json'))
d = vj['arquivos']

def md5f(p):
    return hashlib.md5(open(p, 'rb').read()).hexdigest()[:8]

for base in ['/root/arrancada', '/var/www/bancada/_arrancada']:
    print('=== base:', base, '(existe' if os.path.isdir(base) else '=== base:', base, '(NAO EXISTE')
    if not os.path.isdir(base):
        print()
        continue
    bad = []
    for nome, h in d.items():
        p = os.path.join(base, nome)
        if not os.path.exists(p):
            bad.append((nome, h, 'AUSENTE'))
            continue
        real = md5f(p)
        if real != h:
            bad.append((nome, h, real))
    print('  versoes.json md5 == disco:', 'SIM (19/19)' if not bad else 'NAO (%d/%d divergem)' % (len(bad), len(d)))
    for n, h, r in bad:
        print('    %-22s versoes=%-9s disco=%s' % (n, h, r))
    # mtimes
    import datetime
    idx = os.path.join(base, 'index.html')
    if os.path.exists(idx):
        print('  index.html mtime:', datetime.datetime.fromtimestamp(os.path.getmtime(idx)).strftime('%Y-%m-%d %H:%M:%S'))
    print()
