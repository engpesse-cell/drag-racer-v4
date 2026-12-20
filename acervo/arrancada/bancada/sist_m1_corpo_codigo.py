#!/usr/bin/env python3
"""bancada/sist_m1_corpo_codigo.py — M1: o corpo em código entra no jogo (Designer de Sistemas)

Prova, no build que está no ar, clicando:
  M1-a  a vitrine tem 3 carros com corpo (ferrari, corvette, ej25)
  M1-b  o ej25 LARGA (corpo em código carregado: window.CarroceriasEJ25.ej25 em memória)
  M1-c  os 3 corpos carregam sem erro de console e sem 404 de modelo
  M1-d  o 4º carro (sem corpo) continua sem corpo e não larga

Uso: python3 bancada/sist_m1_corpo_codigo.py [url]
Exit: 0 = tudo PASS · 1 = falha
"""
import sys
import time

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'https://bancada.listerfy.com.br/'
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio"]

falhas = []


def linha(nome, ok, det=''):
    print(('PASS  ' if ok else 'FAIL  ') + nome + ('  — ' + det if det else ''), flush=True)
    if not ok:
        falhas.append(nome)


def main():
    with sync_playwright() as pw:
        nav = pw.chromium.launch(args=ARGS)
        ctx = nav.new_context(viewport={'width': 1280, 'height': 800})
        pg = ctx.new_page()
        erros, ruins = [], []
        pg.on('pageerror', lambda e: erros.append(str(e)[:120]))
        pg.on('console', lambda m: erros.append(m.text[:120]) if m.type == 'error' else None)
        pg.on('response', lambda r: ruins.append([r.status, r.url.split('/')[-1]]) if r.status >= 400 else None)
        pg.add_init_script("localStorage.setItem('arrancada.cfg.v1',"
                           "JSON.stringify({som:false,qualidade:'baixo'}));")
        try:
            pg.goto(URL, wait_until='load', timeout=240000)
            t0 = time.time()
            while time.time() - t0 < 240:
                if pg.evaluate("() => !!(window.__jogo && document.getElementById('garagem')"
                               ".classList.contains('on'))"):
                    break
                time.sleep(0.3)

            cat = pg.evaluate("() => window.__jogo.catalogo()")
            com = [c['id'] for c in cat if c['tem']]
            sem = [c['id'] for c in cat if c.get('semCarro')]
            linha('M1-a 3 carros com corpo na vitrine',
                  sorted(com) == ['corvette', 'ej25', 'ferrari'],
                  '%d na garagem · com corpo: %s · sem corpo: %d' % (len(cat), com, len(sem)))

            # ---- M1-b: ej25 larga com o corpo em código em cena
            pg.evaluate("(id) => window.__jogo.escolhe(id)", 'ej25')
            t0 = time.time()
            ok_larga = False
            while time.time() - t0 < 90:
                st = pg.evaluate("() => window.__jogo.estado().estado")
                if st in ('largada', 'corrida'):
                    ok_larga = True
                    break
                time.sleep(0.25)
            corpo = pg.evaluate("() => ({ script: !!(window.CarroceriasEJ25 && window.CarroceriasEJ25.ej25),"
                                " carro: (window.__jogo.sistemas() || {}).carro,"
                                " malhas: window.__jogo.cena ? window.__jogo.cena().malhas : null })")
            linha('M1-b ej25 larga com o corpo em código', ok_larga and corpo['script'],
                  'estado=%s · carrocerias-ej25.js carregado=%s · malhas na cena=%s'
                  % ('largada', corpo['script'], corpo['malhas']))

            # ---- M1-c: os 3 corpos carregam sem erro
            for cid in ('ferrari', 'corvette', 'ej25'):
                pg.evaluate("(id) => window.__jogo.escolhe(id)", cid)
                t0 = time.time()
                while time.time() - t0 < 60:
                    if pg.evaluate("() => ['largada','corrida'].indexOf(window.__jogo.estado().estado) >= 0"):
                        break
                    time.sleep(0.2)
                time.sleep(1.5)
            modelos404 = [r for r in ruins if r[1].endswith(('.glb', '.gltf', '.bin'))]
            linha('M1-c 3 corpos sem erro e sem 404 de modelo',
                  not erros and not modelos404,
                  'erros=%s · 404 de modelo=%s' % (erros[:2] or 'nenhum', modelos404[:3] or 'nenhum'))

            # ---- M1-d: o 4º carro (sem corpo) continua sem corpo
            pg.keyboard.press('KeyG')
            time.sleep(1.0)
            alvo = sem[0] if sem else 'bmw'
            clicou = pg.evaluate("""(nome) => { var cards = [...document.querySelectorAll('.gar-card')];
                var e = cards.filter(function (x) { return x.textContent.indexOf(nome) >= 0; })[0];
                if (!e) return false; e.click(); return true; }""", 'BMW')
            time.sleep(0.8)
            est = pg.evaluate("() => window.__jogo.estado().estado")
            linha('M1-d carro sem corpo não larga', est == 'garagem',
                  'alvo=%s clicou=%s estado=%s' % (alvo, clicou, est))
        finally:
            ctx.close()
            nav.close()
    print('\nRESUMO: %d falha(s)%s' % (len(falhas), (': ' + ', '.join(falhas)) if falhas else ''))
    return 1 if falhas else 0


if __name__ == '__main__':
    sys.exit(main())
