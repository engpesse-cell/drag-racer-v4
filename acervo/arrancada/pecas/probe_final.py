"""Fecho do item 1 (cunha) e item 2 (carga) com medicao, nao com opiniao.

Correcoes desta versao:
  - o ESTADO anterior usava `T.Vector2` (T nao existe no escopo do evaluate) e
    estourava ReferenceError -> `estado` vinha null e o laco nunca confirmava
    "corrida". Agora usa window.__T.
  - rede x parse: le performance.getEntriesByName(url) do GLB. Se transferSize
    for pequeno e duration alta, o gargalo e parse/CPU; se duration for alta com
    transferSize alto, e' rede.
  - a cunha pode ser POSICIONAL: 5 prints ao longo de 40 s dirigindo, cada um
    com contagem de preto no canto. Um print so nao decide nada.

Uso: python probe_final.py [espera_s] [dirigir_s]
Saida: final.json + final_XX.png em /root/arrancada/pecas
"""
import json
import sys
from pathlib import Path

from PIL import Image
import numpy as np
from playwright.sync_api import sync_playwright

PECAS = Path('/root/arrancada/pecas')
ESPERA = int(sys.argv[1]) if len(sys.argv) > 1 else 170
DIRIGIR = int(sys.argv[2]) if len(sys.argv) > 2 else 40
URL = ("https://bancada.listerfy.com.br/antigo.html"
       "?carro=audi&pista=rota66&modo=livre&auto=1&dirigir=1")
CAIXA = (600, 60, 720, 200)

KICK = """() => {
  var h = document.getElementById('hub'); if (h) h.style.display = 'none';
  var g = document.getElementById('garagem'); if (g) g.classList.remove('on');
  if (window.Jogo && Jogo.carrega) { try { Jogo.carrega(); } catch (e) {} }
  return true;
}"""

ESTADO = """() => {
  var o = { t: Math.round(performance.now()) };
  try { var d = window.__jogo.diag(); o.estado = d.estado; o.km = d.km;
        o.vel = d.vel; o.marcha = d.marcha; } catch (e) { o.estado = 'erro:' + e.message; }
  var cv = document.querySelector('canvas');
  if (cv) { o.canvasAttr = [cv.width, cv.height]; o.canvasCss = [cv.clientWidth, cv.clientHeight]; }
  try { var r = window.__renderer;
        if (r) { var T = window.__T;
                 var sz = r.getSize(new T.Vector2());
                 o.renderer = { size: [sz.x, sz.y], dpr: r.getPixelRatio(),
                                buffer: [r.domElement.width, r.domElement.height] }; } } catch (e) {}
  return o;
}"""

REDE = """(urls) => {
  var todos = performance.getEntriesByType('resource') || [];
  var acha = function (u) { for (var i = 0; i < todos.length; i++) {
      if (todos[i].name.split('?')[0].slice(-u.length) === u) return todos[i]; } return null; };
  return { url: urls[0], entrada: (function () {
             var e = acha(urls[0]);
             if (!e) return null;
             // inicio/fim em relacao ao navigationStart: separa ESPERA EM FILA
             // (inicio tarde) de DECODIFICACAO (inicio cedo, fim tarde).
             return { inicio: Math.round(e.startTime), fim: Math.round(e.responseEnd),
                      dur: Math.round(e.duration), transfer: e.transferSize }; })(),
           modelos: todos.filter(function (r) { return r.name.indexOf('/models/') >= 0; })
             .map(function (r) { return { n: r.name.split('/').pop(),
               inicio: Math.round(r.startTime), fim: Math.round(r.responseEnd),
               dur: Math.round(r.duration), transfer: r.transferSize }; }) };
}"""


def preto(png, caixa=CAIXA):
    a = np.array(Image.open(png).convert('RGB'))
    x0, y0, x1, y1 = caixa
    c = a[y0:y1, x0:x1]
    m = (c[:, :, 0] < 25) & (c[:, :, 1] < 25) & (c[:, :, 2] < 25)
    n = int(m.sum())
    tot = c.shape[0] * c.shape[1]
    perfil = {}
    if n > 150:                       # so descreve a forma se houver mancha
        for y in range(0, c.shape[0], 8):
            xs = np.where(m[y])[0]
            if len(xs):
                perfil[int(y + y0)] = [int(xs.min() + x0), int(xs.max() + x0), len(xs)]
    return {'preto_px': n, 'pct': round(100.0 * n / tot, 2), 'perfil': perfil}


def main():
    out = {'url': URL, 'prints': []}
    with sync_playwright() as p:
        pg = p.chromium.launch(args=['--use-gl=swiftshader',
                                     '--enable-unsafe-swiftshader']).new_page(
            viewport={'width': 720, 'height': 405})
        erros = []
        pg.on('pageerror', lambda e: erros.append(str(e)[:160]))
        pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
        pg.evaluate(KICK)
        estado = None
        for _ in range(int(ESPERA / 2)):
            pg.wait_for_timeout(2000)
            try:
                estado = pg.evaluate(ESTADO)
            except Exception as e:
                estado = {'estado': 'eval:' + str(e)[:80]}
            if estado.get('estado') == 'corrida':
                break
        out['estado_no_arranque'] = estado
        out['etapas'] = pg.evaluate('() => window.__etapas || []')
        try:
            out['rede'] = pg.evaluate(REDE, ['/models/audi-opt.glb'])
        except Exception as e:
            out['rede'] = 'erro:' + str(e)[:120]

        passos = max(1, DIRIGIR // 8)
        for i in range(passos):
            pg.wait_for_timeout(8000)
            png = PECAS / f'final_{i:02d}.png'
            pg.screenshot(path=str(png))
            try:
                est = pg.evaluate(ESTADO)
            except Exception:
                est = {}
            out['prints'].append(dict(i=i, png=str(png), estado=est, **preto(png)))
        out['erros'] = erros[-5:]
        pg.close()

    (PECAS / 'final.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
    glb = [t for t in out['etapas'] if 'glb' in t[1]]
    for t in glb:
        print('etapa', t)
    if glb and len(glb) >= 2:
        print(f"GLB: {glb[-1][0] - glb[0][0]} ms ({glb[0][1]})")
    for r in out['prints']:
        e = r.get('estado') or {}
        print(f"  #{r['i']} preto={r['preto_px']:>5} ({r['pct']:>5}%)  "
              f"estado={e.get('estado')} km={e.get('km')} vel={e.get('vel')}")
    print('OK final.json')


if __name__ == '__main__':
    main()
