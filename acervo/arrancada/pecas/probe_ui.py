"""Uma corrida, três respostas: tempo de carga, o que é a mancha do canto e a tela.

1) carimba o relógio em cada etapa do boot (`window.__etapas`, `[3D]` do carregador);
2) dirige e pergunta ao DOM o que está no pixel do canto superior direito
   (`elementFromPoint`) — se responder um <canvas>, a mancha é 3D; se responder div,
   é enfeite de tela;
3) salva o print.
"""
import sys, json, time
from playwright.sync_api import sync_playwright

ESPERA = float(sys.argv[1]) if len(sys.argv) > 1 else 120.0
DIRIGIR = float(sys.argv[2]) if len(sys.argv) > 2 else 12.0
OUT = sys.argv[3] if len(sys.argv) > 3 else '/root/arrancada/pecas/mancha_ui.png'
URL = ('https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66'
       '&modo=livre&auto=1&dirigir=1&v=%d' % int(time.time()))

etapas, erros, t0 = [], [], time.time()


def loga(m):
    dt = round(time.time() - t0, 2)
    if m.text.startswith('[3D]'):
        etapas.append([dt, m.text])
    elif m.type in ('error', 'warning') and 'GPU stall' not in m.text:
        erros.append([dt, m.text[:150]])


JS_PIXEL = r'''() => {
  const pts = [[660,140],[700,120],[640,180],[300,120],[60,120],[360,40]];
  const descreve = (el) => {
    if (!el) return null;
    const c = el.className && el.className.toString ? el.className.toString() : '';
    const st = getComputedStyle(el);
    return { tag: el.tagName, id: el.id || '', cls: c.slice(0, 60),
             bg: st.backgroundColor, op: st.opacity, z: st.zIndex,
             w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height };
  };
  return {
    canvas: (function(){ const c = document.querySelector('canvas');
      return c ? { w: c.width, h: c.height, css: [c.clientWidth, c.clientHeight] } : null; })(),
    pixels: pts.map(p => ({ xy: p, el: descreve(document.elementFromPoint(p[0], p[1])) })),
    overlays: Array.from(document.body.children).filter(e => {
      const st = getComputedStyle(e);
      return st.position === 'fixed' || st.position === 'absolute';
    }).map(e => ({ id: e.id || '', cls: (e.className||'').toString().slice(0,40),
                   vis: getComputedStyle(e).display, z: getComputedStyle(e).zIndex,
                   bg: getComputedStyle(e).backgroundColor, op: getComputedStyle(e).opacity }))
  };
}'''

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
                                  '--disable-gpu-sandbox', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 720, 'height': 405}, device_scale_factor=1)
    pg.on('console', loga)
    pg.on('pageerror', lambda e: erros.append([round(time.time() - t0, 2), 'pageerror: %s' % e]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    t_html = round(time.time() - t0, 2)
    pg.evaluate('''() => { var h = document.getElementById('hub'); if (h) h.style.display = 'none';
        var g = document.getElementById('garagem'); if (g) g.classList.remove('on');
        try { window.__pediuJogo = true; } catch (e) {}
        if (window.Jogo && Jogo.estado() === 'parado' && Jogo.carrega) Jogo.carrega(); }''')
    t_pedido = round(time.time() - t0, 2)
    pronto = None
    while time.time() - t0 < ESPERA:
        try:
            e = pg.evaluate('''() => { const j = (window.__jogo && window.__jogo.diag) ? window.__jogo.diag() : null;
                return { carga: !!document.getElementById('carga-tela'), estado: j && j.estado }; }''')
            if (not e['carga']) and e['estado'] == 'corrida':
                pronto = round(time.time() - t0, 2)
                break
        except Exception:
            pass
        pg.wait_for_timeout(250)
    pg.wait_for_timeout(int(DIRIGIR * 1000))
    ui = pg.evaluate(JS_PIXEL)
    est = pg.evaluate('''() => {
        const j = (window.__jogo && window.__jogo.diag) ? window.__jogo.diag() : null;
        const s = (window.__jogo && window.__jogo.estado) ? window.__jogo.estado() : null;
        return { etapas: window.__etapas || [], fila: window.__carregaFila || null,
                 estado: j && j.estado, fps: s && s.fps,
                 x: s && s.carro ? +s.carro.x.toFixed(1) : null,
                 vel: s && s.carro ? Math.round(s.carro.v * 3.6) : null,
                 cam: window.__camera ? [+window.__camera.position.x.toFixed(1),
                       +window.__camera.position.y.toFixed(1), +window.__camera.position.z.toFixed(1)] : null }; }''')
    try:
        pg.evaluate('''() => { var h = document.getElementById('hub'); if (h) h.style.display = 'none'; }''')
        pg.screenshot(path=OUT, timeout=9000)
    except Exception as e:
        erros.append(['print', str(e)[:120]])
    nav.close()

print(json.dumps({'html_s': t_html, 'pedido_s': t_pedido, 'jogavel_s': pronto,
                  'etapas_carregador': etapas, 'etapas_boot': est['etapas'],
                  'estado': est, 'ui': ui, 'erros': erros[:10], 'png': OUT},
                 indent=1, ensure_ascii=False))
