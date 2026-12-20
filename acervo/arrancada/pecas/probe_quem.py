"""Atribuicao da cunha do canto: canvas puro x cada camada de DOM (item 1, 21/11).

Ja medido:
  - raycast nos pixels da cunha -> ZERO geometria (nao e malha 3D);
  - body/html = rgb(9,11,15) e #hub.on = rgb(9,11,15) (opaco, acima do canvas);
  - a cunha e preta pura: ou e' DOM, ou e' buraco de canvas deixando ver a tinta.
Aqui cada camada e' ligada sozinha, na MESMA corrida, e o canto e' contado em pixel.
Quem acender a cunha e' o culpado.

Uso: python probe_quem.py [espera_s] [dirigir_s]
"""
import sys, json, time
from PIL import Image
import numpy as np
from playwright.sync_api import sync_playwright

ESPERA = float(sys.argv[1]) if len(sys.argv) > 1 else 160.0
DIRIGIR = float(sys.argv[2]) if len(sys.argv) > 2 else 12.0
URL = ('https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66'
       '&modo=livre&auto=1&dirigir=1&v=%d' % int(time.time()))
# regiao da cunha, longe do botao MODO MOTO (que vive em y 14..49)
CAIXA = (600, 60, 720, 200)


def conta(caminho):
    a = np.array(Image.open(caminho).convert('RGB'))
    x0, y0, x1, y1 = CAIXA
    r = a[y0:y1, x0:x1]
    preto = (r[:, :, 0] < 25) & (r[:, :, 1] < 25) & (r[:, :, 2] < 25)
    return int(preto.sum()), round(100.0 * preto.mean(), 2)


JS_SO_CANVAS = r'''() => {
  // esconde TODO filho de body que nao seja o canvas do 3D
  window.__ocultos = [];
  Array.from(document.body.children).forEach(function (e) {
    if (e.tagName === 'CANVAS' && e.id === 'pista3d') return;
    window.__ocultos.push([e.id || e.className.toString().slice(0,30), e.style.display]);
    e.style.display = 'none';
  });
  return window.__ocultos.map(function (o) { return o[0]; });
}'''

JS_MOSTRA = r'''(lista) => {
  // mostra so os ids pedidos (o resto continua oculto)
  Array.from(document.body.children).forEach(function (e) {
    var k = e.id || '';
    e.style.display = (lista.indexOf(k) >= 0) ? '' : 'none';
  });
  return lista.filter(function (k) { return !!document.getElementById(k); });
}'''

t0 = time.time()
res = {'estados': [], 'jogavel_s': None, 'erros': []}
with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
                                  '--disable-gpu-sandbox', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 720, 'height': 405}, device_scale_factor=1)
    pg.on('pageerror', lambda e: res['erros'].append(str(e)[:120]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    pg.evaluate('''() => { var h = document.getElementById('hub'); if (h) h.style.display = 'none';
        var g = document.getElementById('garagem'); if (g) g.classList.remove('on');
        try { window.__pediuJogo = true; } catch (e) {}
        if (window.Jogo && Jogo.estado() === 'parado' && Jogo.carrega) Jogo.carrega(); }''')
    while time.time() - t0 < ESPERA:
        try:
            e = pg.evaluate('''() => { const j = (window.__jogo && window.__jogo.diag) ? window.__jogo.diag() : null;
                return { carga: !!document.getElementById('carga-tela'), estado: j && j.estado }; }''')
            if (not e['carga']) and e['estado'] == 'corrida':
                res['jogavel_s'] = round(time.time() - t0, 2)
                break
        except Exception:
            pass
        pg.wait_for_timeout(250)
    pg.wait_for_timeout(int(DIRIGIR * 1000))

    # 0) BASELINE: tela como o dono ve (so o hub escondido, como nas outras sondas)
    pg.screenshot(path='/root/arrancada/pecas/quem_0_base.png', timeout=9000)
    n, pct = conta('/root/arrancada/pecas/quem_0_base.png')
    res['estados'].append({'estado': 'baseline (tela como o dono ve)', 'preto_px': n, 'pct': pct})

    # 1) SO O CANVAS: se a cunha sumir aqui, ela e' DOM
    filhos = pg.evaluate(JS_SO_CANVAS)
    res['filhos_body'] = filhos
    pg.wait_for_timeout(1200)
    pg.screenshot(path='/root/arrancada/pecas/quem_1_canvas.png', timeout=9000)
    n, pct = conta('/root/arrancada/pecas/quem_1_canvas.png')
    res['estados'].append({'estado': 'SO canvas (sem DOM por cima)', 'preto_px': n, 'pct': pct})

    # 2) cada camada sozinha: quem acende a cunha?
    for ident in filhos:
        try:
            pg.evaluate(JS_MOSTRA, [ident])
            pg.wait_for_timeout(900)
            cam = '/root/arrancada/pecas/quem_2_%s.png' % ''.join(
                c for c in ident if c.isalnum())[:22]
            pg.screenshot(path=cam, timeout=9000)
            n, pct = conta(cam)
            res['estados'].append({'estado': 'so ' + ident, 'preto_px': n, 'pct': pct, 'png': cam})
        except Exception as e:
            res['erros'].append('camada %s: %s' % (ident, str(e)[:80]))

    # 3) volta tudo (baseline restaurado)
    try:
        pg.evaluate('() => { Array.from(document.body.children).forEach(function(e){ e.style.display=""; }); '
                    'var h=document.getElementById("hub"); if(h) h.style.display="none"; }')
        pg.wait_for_timeout(900)
        pg.screenshot(path='/root/arrancada/pecas/quem_3_tudo.png', timeout=9000)
        n, pct = conta('/root/arrancada/pecas/quem_3_tudo.png')
        res['estados'].append({'estado': 'tudo de volta (hub escondido)', 'preto_px': n, 'pct': pct})
    except Exception as e:
        res['erros'].append('restaura: %s' % str(e)[:80])
    nav.close()

json.dump(res, open('/root/arrancada/pecas/quem.json', 'w'), ensure_ascii=False, indent=1)
print('OK quem.json')
