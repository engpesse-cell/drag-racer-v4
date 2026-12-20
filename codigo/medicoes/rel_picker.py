import json, re, os
b = '/var/www/bancada'
fx = open(b + '/fluxo-largada.js').read()
out = []
out.append('=== CARDS DO PICKER (fluxo-largada.js) ===')
for m in re.finditer(r"\{[^{}]*id:\s*'([a-z0-9_]+)'[^{}]*\}", fx):
    bloco = m.group(0)
    nome = re.search(r"nome:\s*'([^']+)'", bloco)
    tem = re.search(r"temCarro:\s*(true|false)", bloco)
    out.append('  id=%-13s nome=%-22s temCarro=%s' % (m.group(1), nome.group(1) if nome else '?', tem.group(1) if tem else '?'))
# fallback: lista de ids no picker
ids = re.findall(r"id:\s*'([a-z0-9_]+)'", fx)
out.append('  ids citados no fluxo: %s' % sorted(set(ids)))

cat = json.load(open(b + '/carros.json'))
itens = cat.get('carros', cat) if isinstance(cat, dict) else cat
if isinstance(itens, dict):
    itens = list(itens.values())
out.append('')
out.append('=== temCarro por ficha (carros.json) ===')
for c in itens:
    out.append('  %-13s temCarro=%-6s kg=%-6s marchas=%-3s carroceria=%s' % (
        c.get('id'), c.get('temCarro'), c.get('kg'), c.get('marchas'), str(c.get('carroceria'))[:28]))

out.append('')
out.append('=== mapa id -> malha 3D (jogo.js) ===')
j = open(b + '/jogo.js').read()
for m in re.finditer(r"(?:CARGAS|MALHAS|MODELOS)\s*=\s*\{", j):
    ini = m.end() - 1
    fim = j.find('};', ini)
    out.append(j[ini:ini + 1200])
# porId
for m in re.finditer(r"var porId\s*=\s*", j):
    out.append('--- porId em %d' % m.start())
open('/tmp/rel_picker.txt', 'w').write('\n'.join(out))
print('ok')
