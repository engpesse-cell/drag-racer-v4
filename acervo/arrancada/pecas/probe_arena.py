"""Sonda da arena: lista o que ainda fica VISIVEL do lado da arquibancada (z < -12) na
pista livre. Serve para esconder por identificador medido, nao por chute."""
import sys, json, time
from playwright.sync_api import sync_playwright

URL = ('https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66'
       '&modo=livre&auto=1&v=%d' % int(time.time()))

JS_ESTADO = "() => { const j = (window.__jogo && window.__jogo.diag) ? window.__jogo.diag() : null; return (j && j.estado) || ''; }"

JS_LISTA = """
() => {
  const out = [], bb = new THREE.Box3();
  const raiz = (window.Pista && Pista.grupo) ? Pista.grupo : null;
  if (!raiz) return ['sem Pista.grupo'];
  raiz.traverse(function (o) {
    if (!o.isInstancedMesh) return;
    if (!o.visible) return;
    bb.setFromObject(o);
    if (bb.isEmpty()) return;
    const cz = (bb.min.z + bb.max.z) / 2;
    
    const g = o.geometry;
    out.push({
      nome: o.name || '(sem nome)',
      tipo: o.type,
      count: o.count || null,
      cz: +cz.toFixed(1),
      geo: g ? g.type : null,
      tris: g ? Math.round((g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0)) / 3) : null
    });
  });
  return out.slice(0, 40);
}
"""

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 640, 'height': 360})
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    for _ in range(90):
        if pg.evaluate(JS_ESTADO) == 'corrida':
            break
        pg.wait_for_timeout(500)
    lista = pg.evaluate(JS_LISTA)
    nav.close()

print(json.dumps(lista, ensure_ascii=False, indent=1))
