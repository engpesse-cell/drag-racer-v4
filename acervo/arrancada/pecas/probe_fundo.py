"""A cunha do canto e' BURACO TRANSPARENTE do canvas ou TINTA do WebGL? (21/11)

Ja medido e descartado:
  - geometria ... raycast em 5 pixels da cunha -> ZERO hit (nao e malha da cena);
  - DOM ........ com SO o canvas visivel, a cunha continua (3191 px pretos);
  - ordem ...... #hub.on esta acima do canvas mas so responde por 2054 px.
Sobra uma duvida unica: o canvas esta TRANSPARENTE naquele recorte (e aparece o
#090b0f do body) ou o WebGL pinta preto ali?

Teste decisivo, tres prints do MESMO quadro:
  A) baseline                      -> preto
  B) body/html pintados de MAGENTA -> se virar magenta, e' buraco transparente
  C) scene.background magenta      -> se virar magenta, e' fundo 3D

Uso: python probe_fundo.py [espera_s] [dirigir_s]
Saida: fundo.json
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image
import numpy as np
from playwright.sync_api import sync_playwright

ESPERA = int(sys.argv[1]) if len(sys.argv) > 1 else 170
DIRIGIR = int(sys.argv[2]) if len(sys.argv) > 2 else 12
URL = ("https://bancada.listerfy.com.br/antigo.html"
       "?carro=audi&pista=rota66&modo=livre&auto=1&dirigir=1")
CAIXA = (600, 60, 720, 200)     # canto superior direito, sem o botao MODO MOTO

KICK = """() => {
  var h = document.getElementById('hub'); if (h) h.style.display = 'none';
  var g = document.getElementById('garagem'); if (g) g.classList.remove('on');
  if (window.Jogo && Jogo.carrega) { try { Jogo.carrega(); } catch (e) {} }
  return true;
}"""

ESTADO = """() => {
  var r = window.__renderer || null;
  var cv = document.querySelector('canvas');
  var out = { estado: null, canvasAttr: cv ? [cv.width, cv.height] : null,
              canvasCss: cv ? [cv.clientWidth, cv.clientHeight] : null };
  try { var d = window.__jogo && window.__jogo.diag ? window.__jogo.diag() : null;
        if (d) out.estado = d.estado; } catch (e) {}
  if (r) {
    var sz = r.getSize(new T.Vector2()),
        vp = r.getViewport(new T.Vector4());
    out.renderer = {
      size: [sz.x, sz.y],
      dpr: r.getPixelRatio(),
      buffer: [r.domElement.width, r.domElement.height],
      viewport: [vp.x, vp.y, vp.z, vp.w],
      scissorTest: r.getScissorTest(),
      autoClear: r.autoClear,
      clearColor: (function () { var c = new T.Color(); r.getClearColor(c);
                    return [c.r, c.g, c.b]; })(),
      clearAlpha: r.getClearAlpha(),
      alpha: r.getContext().getContextAttributes().alpha
    };
    var cam = window.__camera;
    out.camera = cam ? { fov: cam.fov, aspect: cam.aspect,
                         far: cam.far, rot: [cam.rotation.x, cam.rotation.y,
                                             cam.rotation.z] } : null;
    var bg = window.__cena.background;
    out.bg = bg && bg.isColor ? [bg.r, bg.g, bg.b] : String(bg && bg.type);
  }
  return out;
}"""


def medir(png):
    a = np.array(Image.open(png).convert('RGB'))
    x0, y0, x1, y1 = CAIXA
    c = a[y0:y1, x0:x1]
    preto = int(((c[:, :, 0] < 25) & (c[:, :, 1] < 25) & (c[:, :, 2] < 25)).sum())
    magenta = int(((c[:, :, 0] > 200) & (c[:, :, 1] < 80) & (c[:, :, 2] > 200)).sum())
    return {'preto_px': preto, 'magenta_px': magenta,
            'caixa_px': int(c.shape[0] * c.shape[1]),
            'preto_pct': round(100.0 * preto / (c.shape[0] * c.shape[1]), 2),
            'magenta_pct': round(100.0 * magenta / (c.shape[0] * c.shape[1]), 2)}


def main():
    saida = {'caixa': CAIXA, 'prints': []}
    pasta = Path(tempfile.mkdtemp(prefix='fundo_'))
    with sync_playwright() as p:
        pg = p.chromium.launch(args=['--use-gl=swiftshader',
                                     '--enable-unsafe-swiftshader']).new_page(
            viewport={'width': 720, 'height': 405})
        erros = []
        pg.on('pageerror', lambda e: erros.append(str(e)[:160]))
        pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
        pg.evaluate(KICK)
        pronto = None
        for _ in range(int(ESPERA / 2)):
            pg.wait_for_timeout(2000)
            try:
                pronto = pg.evaluate(ESTADO)
            except Exception:
                pronto = None
            if pronto and pronto.get('estado') == 'corrida':
                break
        if DIRIGIR:
            pg.wait_for_timeout(DIRIGIR * 1000)
        saida['estado'] = pronto
        try:
            saida['etapas'] = pg.evaluate('() => window.__etapas || []')   # cronometro do boot (item 2)
        except Exception:
            saida['etapas'] = []

        # A) baseline
        pa = pasta / 'A_base.png'
        pg.screenshot(path=str(pa))
        saida['prints'].append(dict(rotulo='A baseline', png=str(pa), **medir(pa)))

        # B) body e html em MAGENTA: se a cunha virar magenta, e' buraco transparente
        pg.evaluate("""() => { document.documentElement.style.background = '#ff00ff';
                               document.body.style.background = '#ff00ff'; }""")
        pg.wait_for_timeout(600)
        pb = pasta / 'B_body_magenta.png'
        pg.screenshot(path=str(pb))
        saida['prints'].append(dict(rotulo='B body magenta', png=str(pb), **medir(pb)))

        # C) fundo da cena em MAGENTA: se a cunha virar magenta, e' o fundo 3D
        pg.evaluate("""() => { try { window.__cena.background = new window.__T.Color(0xff00ff); } catch (e) {} }""")
        pg.wait_for_timeout(800)
        pc = pasta / 'C_cena_magenta.png'
        pg.screenshot(path=str(pc))
        saida['prints'].append(dict(rotulo='C cena magenta', png=str(pc), **medir(pc)))

        saida['erros'] = erros[-5:]
        pg.close()

    Path('fundo.json').write_text(json.dumps(saida, ensure_ascii=False, indent=1))
    for r in saida['prints']:
        print(f"{r['rotulo']:<18} preto={r['preto_px']:>5} ({r['preto_pct']:>5}%)  "
              f"magenta={r['magenta_px']:>5} ({r['magenta_pct']:>5}%)")
    print('OK fundo.json')


if __name__ == '__main__':
    main()
