#!/usr/bin/env python3
"""bancada/prova_motor_corsa16.py — MOTOR MONTADO NO CORSA16: print + custo + encaixe

Ordem do regente 21/11: monta o motor no corsa16 (âncora do palco), prova com PRINT,
mede draw calls em ?ver=motor ligado/desligado e a folga da caixa do motor dentro do corpo.

Usa servidor local próprio (a bancada :8932 está fora):
    python3 -m http.server 8944  (rodado por este script)

Saída: arte/lab/motor-corsa16.png + números no stdout.
"""
import base64
import os
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

RAIZ = '/root/arrancada'
PORTA = 8944
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        "--mute-audio", "--autoplay-policy=no-user-gesture-required"]

JS_MEDIDAS = """() => {
  var T = window.THREE || {};
  var cena = window.__cena, r = window.__renderer;
  var motor = null, grupo = null;
  if (cena) cena.traverse(function (o) { if (o.name === 'motor-montado') motor = o; });
  if (motor) grupo = motor.parent;
  function cx(o) { var b = new T.Box3().setFromObject(o); return { min: b.min.toArray(), max: b.max.toArray() }; }
  var out = { motorMontado: !!motor, calls: r ? r.info.render.calls : null,
              tris: r ? r.info.render.triangles : null };
  if (motor && grupo) {
    var bm = cx(motor), bg = cx(grupo);
    out.motor = bm; out.corpo = bg;
    out.folga = { x_esq: +(bm.min[0] - bg.min[0]).toFixed(3), x_dir: +(bg.max[0] - bm.max[0]).toFixed(3),
                  y_baixo: +(bm.min[1] - bg.min[1]).toFixed(3), y_cima: +(bg.max[1] - bm.max[1]).toFixed(3),
                  z_frente: +(bm.max[2] - bg.min[2]).toFixed(3), z_tras: +(bg.max[2] - bm.max[2]).toFixed(3) };
  }
  return out;
}"""

JS_PRINT = """() => {
  var cv = document.querySelector('canvas');
  if (!cv) return null;
  try { return cv.toDataURL('image/png').split(',')[1]; } catch (e) { return 'erro:' + e.message; }
}"""


def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1'],
                           cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.5)
    saida = {'motor': None, 'sem': None}
    try:
        with sync_playwright() as pw:
            nav = pw.chromium.launch(args=ARGS)
            # ---------- 1. corrida normal (sem ?ver=motor): custo de referência
            for chave, url in (('sem', 'http://127.0.0.1:%d/index.html' % PORTA),
                               ('motor', 'http://127.0.0.1:%d/index.html?ver=motor' % PORTA)):
                ctx = nav.new_context(viewport={'width': 1280, 'height': 800})
                pg = ctx.new_page()
                erros = []
                pg.on('pageerror', lambda e: erros.append(str(e)[:140]))
                pg.add_init_script("localStorage.setItem('arrancada.cfg.v1',"
                                   "JSON.stringify({som:false,qualidade:'baixo'}));")
                pg.goto(url, wait_until='load', timeout=180000)
                t0 = time.time()
                while time.time() - t0 < 180:
                    if pg.evaluate("() => !!window.__jogo"):
                        break
                    time.sleep(0.4)
                tem_jogo = pg.evaluate("() => !!window.__jogo")
                if tem_jogo:
                    pg.evaluate("() => { var c = window.__jogo.catalogo().filter(function (x) { return x.tem; })[0];"
                                " window.__jogo.escolhe('corsa16'); }")
                    t0 = time.time()
                    while time.time() - t0 < 120:
                        if pg.evaluate("() => window.__jogo.estado().estado in {x:0} || "
                                       "['largada','corrida','garagem'].indexOf(window.__jogo.estado().estado) >= 0"):
                            break
                        time.sleep(0.3)
                    time.sleep(6)   # deixa o GLB do corpo chegar e o motor montar
                    m = pg.evaluate(JS_MEDIDAS)
                    m['erros'] = erros[:2]
                    saida[chave] = m
                    if chave == 'motor' and m.get('motorMontado'):
                        img = pg.evaluate(JS_PRINT)
                        if img and not img.startswith('erro:'):
                            destino = os.path.join(RAIZ, 'arte', 'lab', 'motor-corsa16.png')
                            os.makedirs(os.path.dirname(destino), exist_ok=True)
                            open(destino, 'wb').write(base64.b64decode(img))
                            print('PRINT salvo: ' + destino)
                        else:
                            print('PRINT falhou: ' + str(img)[:80])
                else:
                    saida[chave] = {'erro': 'jogo não abriu', 'erros': erros[:2]}
                ctx.close()
            nav.close()
    finally:
        srv.terminate()

    print('\nCUSTO (renderer.info)')
    for k in ('sem', 'motor'):
        d = saida.get(k) or {}
        print('  %-5s calls=%s tris=%s motorMontado=%s' % (k, d.get('calls'), d.get('tris'), d.get('motorMontado')))
    mt = saida.get('motor') or {}
    if mt.get('folga'):
        print('\nENCAIXE (motor dentro do corpo, metros)')
        print('  x_esq %.3f · x_dir %.3f · y_baixo %.3f · y_cima %.3f' % (
            mt['folga']['x_esq'], mt['folga']['x_dir'], mt['folga']['y_baixo'], mt['folga']['y_cima']))
        print('  motor bbox  min %s max %s' % ([round(v, 3) for v in mt['motor']['min']],
                                               [round(v, 3) for v in mt['motor']['max']]))
        print('  corpo bbox  min %s max %s' % ([round(v, 3) for v in mt['corpo']['min']],
                                               [round(v, 3) for v in mt['corpo']['max']]))
    for k in ('sem', 'motor'):
        d = saida.get(k) or {}
        if d.get('erros'):
            print('  erros(%s): %s' % (k, d['erros']))
    return 0


if __name__ == '__main__':
    sys.exit(main())
