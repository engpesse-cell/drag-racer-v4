"""Perfil de CPU da carga do carro: onde morrem os segundos entre o último byte e a malha em cena.

Abre o jogo, liga o 3D, liga o Profiler do Chrome ANTES do pedido do carro e para quando
`glb jogador chegou` aparece. Agrega o tempo próprio por função e imprime o topo.

Também conta quantas vezes `glb jogador pedido` aparece, para provar se a trava de corpo
em voo (jogo.js) acabou com a recarga tripla.
"""
import sys, json, time
from collections import defaultdict
from playwright.sync_api import sync_playwright

ESPERA = float(sys.argv[1]) if len(sys.argv) > 1 else 70.0
OUT = sys.argv[2] if len(sys.argv) > 2 else 'perfil.json'
SUF = sys.argv[3] if len(sys.argv) > 3 else ''
URL = ('https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66'
       '&modo=livre&auto=1&v=%d%s' % (int(time.time()), SUF))

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = nav.new_page(viewport={'width': 1280, 'height': 720})
    cdp = pg.context.new_cdp_session(pg)
    cdp.send('Profiler.enable')
    cdp.send('Profiler.setSamplingInterval', {'interval': 400})

    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    # liga o 3D pelo mesmo caminho do jogador
    t0 = time.time()
    try:
        pg.wait_for_selector('text=ENTRAR', timeout=20000)
        pg.click('text=ENTRAR')
        pg.wait_for_timeout(600)
        pg.click('text=Pista Livre')
    except Exception as e:
        print('clique falhou:', str(e)[:120])

    cdp.send('Profiler.start')          # perfil começa junto com o boot do 3D
    chegou = None
    for _ in range(int(ESPERA * 2)):
        if pg.evaluate("() => (window.__etapas || []).some(x => /glb jogador chegou/.test(x[1]))"):
            chegou = round(time.time() - t0, 2)
            break
        pg.wait_for_timeout(400)
    prof = cdp.send('Profiler.stop')['profile']

    etapas = pg.evaluate("() => window.__etapas || []")
    pedidos = [e[0] for e in etapas if 'pedido' in e[1]]
    chegadas = [e[0] for e in etapas if 'chegou' in e[1]]
    nav.close()

# ---- agregação do perfil: tempo próprio por função (hitCount x intervalo)
interval_ms = 0.4
nos = {n['id']: n for n in prof['nodes']}
proprio = defaultdict(float)
for sid, nid in enumerate(prof['samples']):
    nos_node = nos.get(nid)
    if not nos_node:
        continue
    cf = nos_node['callFrame']
    url = cf.get('url') or ''
    nome = cf.get('functionName') or '(anônimo)'
    if url and ('/models/' in url or 'three.min.js' in url):
        arq = url.split('/')[-1]
    elif url.startswith('https://bancada.listerfy.com.br/'):
        arq = url.split('/')[-1] or 'index'
    else:
        arq = 'nativo'
    proprio[(arq, nome, cf.get('lineNumber', -1))] += interval_ms

top = sorted(proprio.items(), key=lambda kv: -kv[1])[:20]
res = {
    'carro_chegou_s': chegou,
    'pedidos_ms': pedidos,
    'chegadas_ms': chegadas,
    'amostras_total': len(prof['samples']),
    'top_funcoes': [{'arq': k[0], 'fn': k[1], 'linha': k[2] + 1, 'ms': round(v, 1)} for k, v in top],
}
open(OUT, 'w').write(json.dumps(res, indent=1, ensure_ascii=False))
print(json.dumps(res, indent=1, ensure_ascii=False))
