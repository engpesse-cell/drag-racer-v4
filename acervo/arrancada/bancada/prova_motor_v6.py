#!/usr/bin/env python3
"""bancada/prova_motor_v6.py — motor montado no corsa16: diag + custo + folga + PRINT

Caminho certo (medido pelo regente): antigo.html → ENTRAR → GARAGEM → VER EM 3D.
`index.html` é capa e carrega o 3D sob demanda; sem clicar, __jogo é sempre nulo.

Uso: python3 bancada/prova_motor_v6.py [base]   (default: produção)
"""
import base64
import os
import sys
import time

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'https://bancada.listerfy.com.br'
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        "--mute-audio", "--autoplay-policy=no-user-gesture-required"]

JS_CLICA = """(rot) => {
  var alvos = [].concat([...document.querySelectorAll('button, a, div[role=button], .btn')]);
  var e = alvos.filter(function (x) { return (x.textContent || '').toUpperCase().indexOf(rot) >= 0; })[0];
  if (!e) return false; e.click(); return true;
}"""

JS_FOLGA = """() => {
  var T = window.THREE, cena = window.__cena, motor = null;
  cena.traverse(function (o) { if (o.name === 'motor-montado') motor = o; });
  if (!motor) return { montado: false };
  var grupo = motor.parent;
  var bm = new T.Box3().setFromObject(motor), bg = new T.Box3().setFromObject(grupo);
  return { montado: true,
    folga: { x_esq: +(bm.min.x - bg.min.x).toFixed(3), x_dir: +(bg.max.x - bm.max.x).toFixed(3),
             y_baixo: +(bm.min.y - bg.min.y).toFixed(3), y_cima: +(bg.max.y - bm.max.y).toFixed(3),
             z_frente: +(bm.max.z - bg.min.z).toFixed(3), z_tras: +(bg.max.z - bm.max.z).toFixed(3) },
    motor: { min: bm.min.toArray().map(function (v) { return +v.toFixed(3); }),
             max: bm.max.toArray().map(function (v) { return +v.toFixed(3); }) },
    corpo: { min: bg.min.toArray().map(function (v) { return +v.toFixed(3); }),
             max: bg.max.toArray().map(function (v) { return +v.toFixed(3); }) } };
}"""


def abre_com_3d(nav, url, pg_ref):
    ctx = nav.new_context(viewport={'width': 1280, 'height': 800})
    pg = ctx.new_page()
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)[:140]))
    pg.add_init_script("localStorage.setItem('arrancada.cfg.v1',"
                       "JSON.stringify({som:false,qualidade:'baixo'}));")
    pg.goto(url, wait_until='load', timeout=180000)
    time.sleep(2)
    passos = []
    for rot in ('ENTRAR', 'GARAGEM', 'VER EM 3D'):
        ok = pg.evaluate(JS_CLICA, rot)
        passos.append('%s=%s' % (rot, ok))
        time.sleep(1.5)
        if ok and rot == 'VER EM 3D':
            t0 = time.time()
            while time.time() - t0 < 120:
                if pg.evaluate("() => !!window.__jogo"):
                    break
                time.sleep(0.4)
    return pg, erros, passos


def main():
    with sync_playwright() as pw:
        nav = pw.chromium.launch(args=ARGS)
        res = {}
        for chave, q in (('sem', ''), ('motor', '?ver=motor')):
            pg, erros, passos = abre_com_3d(nav, BASE + '/antigo.html' + q, None)
            tem = pg.evaluate("() => !!window.__jogo")
            print('[%s] %s · __jogo=%s' % (chave, ' '.join(passos), tem))
            if not tem:
                res[chave] = {'erro': 'sem __jogo', 'erros': erros[:2]}
                pg.context.close()
                continue
            pg.evaluate("() => window.__jogo.escolhe('corsa16')")
            time.sleep(8)
            d = pg.evaluate("() => window.__jogo.diag()")
            f = pg.evaluate(JS_FOLGA) if d.get('montado') else {'montado': False}
            d['folga'] = f
            d['erros'] = erros[:2]
            res[chave] = d
            print('    diag: montado=%s vao=%s calls=%s tris=%s internos=%s' % (
                d.get('montado'), d.get('vaoMotor'), d.get('calls'), d.get('tris'), d.get('temInternos')))
            if chave == 'motor' and d.get('montado'):
                img = None
                try:
                    pg.set_default_timeout(90000)
                    img = pg.locator('canvas').first.screenshot(timeout=90000)
                except Exception as e:
                    print('    screenshot falhou (%s); tentando toDataURL' % str(e)[:60])
                    b64 = pg.evaluate("() => { var c=document.querySelector('canvas');"
                                      " try { return c.toDataURL('image/png').split(',')[1]; } catch(err) { return null; } }")
                    img = base64.b64decode(b64) if b64 else None
                if img:
                    destino = '/root/arrancada/arte/lab/motor-corsa16.png'
                    os.makedirs(os.path.dirname(destino), exist_ok=True)
                    open(destino, 'wb').write(img)
                    print('    PRINT: ' + destino + ' (%d KB)' % (len(img) // 1024))
            pg.context.close()
        nav.close()

    print('\nCUSTO')
    for k in ('sem', 'motor'):
        d = res.get(k) or {}
        print('  %-5s calls=%s tris=%s montado=%s erros=%s' % (
            k, d.get('calls'), d.get('tris'), d.get('montado'), d.get('erros') or 'nenhum'))
    m = res.get('motor') or {}
    if m.get('folga', {}).get('montado'):
        g = m['folga']['folga']
        print('\nENCAIXE (m): x_esq %.3f x_dir %.3f y_baixo %.3f y_cima %.3f z_frente %.3f z_tras %.3f'
              % (g['x_esq'], g['x_dir'], g['y_baixo'], g['y_cima'], g['z_frente'], g['z_tras']))
        print('  motor %s .. %s' % (m['folga']['motor']['min'], m['folga']['motor']['max']))
        print('  corpo %s .. %s' % (m['folga']['corpo']['min'], m['folga']['corpo']['max']))
    return 0


if __name__ == '__main__':
    sys.exit(main())
