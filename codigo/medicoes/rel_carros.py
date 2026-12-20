import json, os, re, glob
b = '/var/www/bancada'
cat = json.load(open(b + '/carros.json'))
curvas = json.load(open(b + '/curvas.json'))
if isinstance(cat, dict):
    itens = cat.get('carros', cat)
    if isinstance(itens, dict):
        itens = list(itens.values())
else:
    itens = cat
out = []
out.append('carros.json: %d registros | curvas.json: %d curvas' % (len(itens), len(curvas)))
out.append('')
out.append('%-14s %-22s %-10s %-8s %-6s' % ('id', 'motor(declarado)', 'corpo.js', 'curva?', 'picker'))
# ids no picker
fx = open(b + '/fluxo-largada.js').read()
contrato = open(b + '/contrato.js').read() if os.path.exists(b + '/contrato.js') else ''
def picker(idc):
    return ('verdadeiro' if re.search(r"'%s'" % idc, fx) else '-')
for c in itens:
    i = c.get('id')
    corpo = os.path.exists(b + '/carros/%s.js' % i)
    cur = c.get('motor')
    temcurva = (cur in curvas) or (c.get('curva') in curvas) or (i in curvas)
    out.append('%-14s %-22s %-10s %-8s %-6s' % (i, str(cur)[:22], 'sim' if corpo else 'NAO', 'sim' if temcurva else 'NAO', picker(i)))
# corpos que existem mas nao estao no catalogo
out.append('')
corpos = sorted(os.path.basename(p)[:-3] for p in glob.glob(b + '/carros/*.js'))
ids = set(c.get('id') for c in itens)
out.append('corpos sem ficha no catalogo: %s' % (sorted(set(corpos) - ids),))
out.append('fichas sem corpo (carros/*.js): %s' % (sorted(ids - set(corpos)),))
# chaves de uma ficha
out.append('')
out.append('chaves de uma ficha: %s' % sorted(itens[0].keys()))
open('/tmp/rel_carros.txt', 'w').write('\n'.join(out))
print('ok')
