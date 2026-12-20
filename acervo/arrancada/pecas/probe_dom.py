"""Quem desenha a cunha preta do canto superior direito (item 1, 21/11).

Fatos ja medidos:
  - raycast em 5 pixels da cunha -> ZERO geometria;
  - elementFromPoint nesses pixels -> CANVAS#pista3d (fundo transparente);
  - scene.background = bege 0xE6D7BE e a cunha e preta pura (#000).
Logo o preto NAO vem do 3D. O `elementFromPoint` ignora `pointer-events:none`,
entao um canvas/overlay preto por cima do #pista3d seria invisivel para ele e
visivel no print. Aqui a pagina e lida inteira: todo canvas, todo elemento fixo,
e o que cada um desenha naquele ponto.

Rodagem leve: NAO monta o 3D (sem clique). Uso: python probe_dom.py [espera]
"""
import sys, json, time
from playwright.sync_api import sync_playwright

ESPERA = float(sys.argv[1]) if len(sys.argv) > 1 else 6.0
URL = 'https://bancada.listerfy.com.br/antigo.html?v=%d' % int(time.time())

JS = r'''() => {
  const descreve = (el) => {
    const st = getComputedStyle(el), r = el.getBoundingClientRect();
    return { tag: el.tagName, id: el.id || '', cls: (el.className || '').toString().slice(0, 50),
             rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
             pos: st.position, z: st.zIndex, display: st.display, vis: st.visibility,
             op: st.opacity, pe: st.pointerEvents, bg: st.backgroundColor,
             transform: st.transform, clip: st.clipPath, overflow: st.overflow,
             attrs: el.width !== undefined ? [el.width, el.height] : null,
             mix: st.mixBlendMode, filter: st.filter };
  };
  // 1) todo canvas da pagina
  const canvases = Array.from(document.querySelectorAll('canvas')).map(descreve);
  // 2) todo elemento que ENCOSTA no canto superior direito (x>600, y<220)
  const canto = [];
  document.querySelectorAll('body *').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    if (r.right < 600 || r.top > 230) return;
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || +st.opacity === 0) return;
    if (el.tagName === 'CANVAS') return;                 // ja listado
    if (r.width > 700 && r.height > 380) return;         // fundo de pagina inteira
    canto.push(descreve(el));
  });
  // 3) o que elementFromPoint ve, e o que veria IGNORANDO pointer-events
  const pts = [[690,150],[700,165],[710,130],[675,148]];
  const vistos = pts.map(p => {
    const e = document.elementFromPoint(p[0], p[1]);
    const pilha = document.elementsFromPoint(p[0], p[1]).slice(0,4).map(x =>
      ({ tag: x.tagName, id: x.id || '', cls: (x.className||'').toString().slice(0,40),
         pe: getComputedStyle(x).pointerEvents, bg: getComputedStyle(x).backgroundColor }));
    return { xy: p, topo: e ? (e.id || e.tagName) : null, pilha: pilha };
  });
  return { canvas: canvases, canto: canto, vistos: vistos,
           bodyBg: getComputedStyle(document.body).backgroundColor,
           htmlBg: getComputedStyle(document.documentElement).backgroundColor,
           total: document.querySelectorAll('canvas').length };
}'''

t0 = time.time()
with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
                                  '--disable-gpu-sandbox', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 720, 'height': 405}, device_scale_factor=1)
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    pg.wait_for_timeout(int(ESPERA * 1000))
    out = pg.evaluate(JS)
    out['s'] = round(time.time() - t0, 2)
    pg.screenshot(path='/root/arrancada/pecas/dom_canto.png', timeout=9000)
    nav.close()

json.dump(out, open('/root/arrancada/pecas/dom_canto.json', 'w'), ensure_ascii=False, indent=1)
print('OK dom_canto.json | canvases:', out['total'])
