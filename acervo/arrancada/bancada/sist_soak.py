#!/usr/bin/env python3
"""bancada/sist_soak.py — 0 pageerror em N MINUTOS DE JOGO (Designer de Sistemas)

Joga de verdade, sem parar: escolhe o carro, larga, troca de marcha, termina, repete e
(re)carrega a pagina no meio. Conta:
  - pageerror / console.error  (a pagina quebrando)
  - ARQ_DIAG.falhas()          (falha com motivo, dentro do diag.js)
  - corridas concluidas, ETs, pageerror por minuto

Criterio: 0 pageerror e 0 erro de console no periodo. Falha de recurso registrada no diag
conta separado (o diag existe para isso) e e' impressa com o motivo.

Uso: python3 bancada/sist_soak.py [minutos] [url]
Exit: 0 = limpo · 1 = apareceu erro
"""
import sys
import time

from playwright.sync_api import sync_playwright

MINUTOS = float(sys.argv[1]) if len(sys.argv) > 1 else 10.0
URL = sys.argv[2] if len(sys.argv) > 2 else 'https://bancada.listerfy.com.br/'
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        "--mute-audio", "--autoplay-policy=no-user-gesture-required"]
DUR = MINUTOS * 60


def main():
    pageerrors, consoleerrors, corridas, ets, recargas = [], [], 0, [], 0
    t0 = time.time()
    with sync_playwright() as pw:
        nav = pw.chromium.launch(args=ARGS)
        ctx = nav.new_context(viewport={'width': 1280, 'height': 800})
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: pageerrors.append('[%.0fs] %s' % (time.time() - t0, str(e)[:160])))
        pg.on('console', lambda m: consoleerrors.append('[%.0fs] %s' % (time.time() - t0, m.text[:160]))
              if m.type == 'error' else None)
        pg.add_init_script("localStorage.setItem('arrancada.cfg.v1',"
                           "JSON.stringify({som:false,qualidade:'baixo'}));")

        def pronto():
            return pg.evaluate("() => !!(window.__jogo && document.getElementById('garagem')"
                               " && document.getElementById('garagem').classList.contains('on'))")

        pg.goto(URL, wait_until='load', timeout=240000)
        while not pronto() and time.time() - t0 < 240:
            time.sleep(0.3)

        print('SOAK %.0f min em %s' % (MINUTOS, URL), flush=True)
        carro = pg.evaluate("() => (window.__jogo.catalogo().find(function (c) { return c.tem; }) || {}).id")
        marcos = 0
        while time.time() - t0 < DUR:
            try:
                # corrida inteira
                pg.evaluate("(id) => window.__jogo.escolhe(id)", carro)
                t = time.time()
                while time.time() - t < 30:
                    if pg.evaluate("() => window.__jogo.estado().estado === 'largada'"):
                        break
                    time.sleep(0.15)
                pg.evaluate("() => window.__jogo.gas(true)")
                t = time.time()
                while time.time() - t < 45:
                    st = pg.evaluate("""() => { var e = window.__jogo.estado();
                        return { estado: e.estado, marcha: e.carro ? e.carro.marcha : 0,
                                 rpm: e.carro ? e.carro.rpm : 0, et: e.resultado ? e.resultado.et : null }; }""")
                    if st['estado'] == 'fim':
                        break
                    if st['rpm'] and st['marcha']:
                        pg.keyboard.press('ArrowUp')      # troca como um jogador
                    time.sleep(0.12)
                pg.evaluate("() => window.__jogo.gas(false)")
                st = pg.evaluate("() => window.__jogo.estado()")
                if st['resultado']:
                    corridas += 1
                    ets.append(st['resultado']['et'])
                # retry (R) e volta pra garagem (G) de vez em quando
                marcos += 1
                if marcos % 3 == 0:
                    pg.keyboard.press('KeyR')
                    time.sleep(1.2)
                if marcos % 5 == 0:
                    pg.keyboard.press('KeyG')
                    time.sleep(0.8)
                # recarrega a pagina no meio (prova de estado estavel)
                if marcos % 7 == 0:
                    pg.reload(wait_until='load', timeout=240000)
                    recargas += 1
                    while not pronto() and time.time() - t0 < DUR:
                        time.sleep(0.3)
            except Exception as e:
                pageerrors.append('[%.0fs] harness: %s' % (time.time() - t0, str(e)[:120]))
                try:
                    pg.reload(wait_until='load', timeout=240000)
                    recargas += 1
                except Exception:
                    break

        diag = []
        try:
            diag = pg.evaluate("() => (window.ARQ_DIAG && window.ARQ_DIAG.falhas()) || []")
        except Exception:
            pass
        save = None
        try:
            save = pg.evaluate("() => { try { return JSON.parse(localStorage.getItem('arrancada.save.v2')); } catch (e) { return null; } }")
        except Exception:
            pass
        ctx.close()
        nav.close()

    dur = (time.time() - t0) / 60.0
    print('corridas concluidas: %d · recargas: %d · pageerror: %d · console.error: %d · diag: %d'
          % (corridas, recargas, len(pageerrors), len(consoleerrors), len(diag)), flush=True)
    if ets:
        print('ET: melhor %.3f s · pior %.3f s · media %.3f s' % (min(ets), max(ets), sum(ets) / len(ets)))
    print('save ao final: %s' % (save if save else 'ausente'))
    for x in pageerrors[:5]:
        print('  PAGEERROR ' + x)
    for x in consoleerrors[:5]:
        print('  CONSOLE   ' + x)
    for d in diag[:5]:
        print('  DIAG      %s: %s' % (d.get('onde'), d.get('motivo')))
    ok = not pageerrors and not consoleerrors
    print('RESULTADO: ' + ('LIMPO' if ok else 'SUJO') + ' em %.1f min' % dur)
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
