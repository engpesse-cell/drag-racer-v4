"""Onde morreram os 9,7 s do carro: rede ou CPU?

Abre a página igual ao jogo, liga o 3D, e lê `performance.getEntriesByType('resource')`
para o GLB do jogador e para a cadeia do Draco. Se a entrada do .glb mostrar
`duration` perto de 9.700 ms, o tempo é REDE (servidor/rota). Se mostrar ~60 ms,
os 9,7 s aconteceram depois do último byte = CPU (wasm, decode, parse).
"""
import sys, json, time
from playwright.sync_api import sync_playwright

ESPERA = float(sys.argv[1]) if len(sys.argv) > 1 else 60.0
OUT = sys.argv[2] if len(sys.argv) > 2 else 'net.json'
URL = ('https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66'
       '&modo=livre&auto=1&v=%d' % int(time.time()))

JS = r'''() => {
  const alvo = /audi-opt\.glb|draco|DRACOLoader/i;
  const res = performance.getEntriesByType('resource')
    .filter(e => alvo.test(e.name))
    .map(e => ({ nome: e.name.split('/').pop().slice(0, 48),
                 inicio: Math.round(e.startTime),
                 dur: Math.round(e.duration),
                 bytes: e.transferSize || e.encodedBodySize || 0,
                 tipo: e.initiatorType }));
  const et = (window.__etapas || []).filter(x => /glb jogador|loop inicio|Pista\.monta/i.test(x[1]));
  return { recursos: res, etapas: et, carregaFila: window.__carregaFila || null };
}'''

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = nav.new_page(viewport={'width': 1280, 'height': 720})
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    # clique no ENTRAR -> menu -> Pista Livre (mesmo caminho do jogador)
    t0 = time.time()
    try:
        pg.wait_for_selector('text=ENTRAR', timeout=20000)
        pg.click('text=ENTRAR')
        pg.wait_for_timeout(800)
        pg.click('text=Pista Livre')
    except Exception as e:
        print('clique falhou:', str(e)[:120])
    # espera o carro chegar (até ESPERA segundos)
    chegou = None
    for _ in range(int(ESPERA * 2)):
        st = pg.evaluate("() => (window.__etapas || []).some(x => /glb jogador chegou/.test(x[1]))")
        if st:
            chegou = round(time.time() - t0, 2)
            break
        pg.wait_for_timeout(500)
    pg.wait_for_timeout(1500)
    d = pg.evaluate(JS)
    d['carro_chegou_s'] = chegou
    d['espera_s'] = ESPERA
    nav.close()

open(OUT, 'w').write(json.dumps(d, indent=1, ensure_ascii=False))
print(json.dumps(d, indent=1, ensure_ascii=False))
