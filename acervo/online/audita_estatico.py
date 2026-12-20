import re, os, json, glob

BASE = '/var/www/bancada'
html = open(os.path.join(BASE, 'antigo.html'), encoding='utf-8', errors='ignore').read()
js = ''
for f in ('jogo.js', 'pista.js', 'cenario.js', 'rodas.js', 'ui.js', 'hud.js', 'suspensao.js', 'fisica.js', 'carrega-jogo.js'):
    p = os.path.join(BASE, f)
    if os.path.exists(p):
        js += open(p, encoding='utf-8', errors='ignore').read()

ids = sorted(set(re.findall(r'id="([A-Za-z0-9_\-]+)"', html)))
sem = [i for i in ids if i not in js]
print(f'botoes/elementos com id no HTML: {len(ids)}')
print(f'sem qualquer referencia no JS: {len(sem)}')
for i in sem:
    print('  -', i)

# telas declaradas
telas = sorted(set(re.findall(r'data-tela="([^"]+)"', html)))
print('telas (data-tela):', telas or 'nenhuma')

# handlers inline
inline = re.findall(r'on(?:click|input|change)="([^"(]+)', html)
print('handlers inline:', len(inline), 'todos presentes no JS:', all(h.strip() in js for h in inline))

# fichas de carro
fichas = sorted(glob.glob(os.path.join(BASE, 'carros', '*.js')))
falta = []
for f in fichas:
    txt = open(f, encoding='utf-8', errors='ignore').read()
    for m in re.findall(r"['\"](/models/[^'\"]+)['\"]", txt):
        p = os.path.join(BASE, m.lstrip('/'))
        if not os.path.exists(p):
            falta.append(f'{os.path.basename(f)} -> {m}')
print(f'fichas: {len(fichas)} | modelos 3D inexistentes: {len(falta)}')
for f in falta:
    print('  -', f)
