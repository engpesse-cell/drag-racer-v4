#!/usr/bin/env python3
"""canto_no_3d.py — ultimo elo: no jogo real, a patinagem chega no worklet e o canto sobe?

Fase A: largada de verdade (arvore -> verde -> gas) e le o que a fisica entrega (slip).
Fase B: empurra Som.entrada({patinando, slip}) — API oficial do som — e mede `canto`.
Separar as duas coisas e o ponto: se B sobe e A nao, o pneu esta certo e a fisica nao patina.
"""
import json, time
from playwright.sync_api import sync_playwright

URL = 'https://bancada.listerfy.com.br/_arrancada/?nc=%d' % int(time.time())
with sync_playwright() as p:
    nav = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required',
                                  '--disable-dev-shm-usage', '--no-sandbox',
                                  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = nav.new_page(viewport={'width': 800, 'height': 500})
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)[:200]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=90000)
    pg.wait_for_function('window.__jogo && window.Som', timeout=90000)
    pg.mouse.click(400, 250); time.sleep(1)
    pg.evaluate("() => { window.__jogo.credito(9999999); window.__jogo.compra('civic'); window.__jogo.escolhe('civic'); }")
    for _ in range(60):
        s = pg.evaluate('() => window.Som.estado()')
        if s.get('rodando'):
            break
        time.sleep(0.25)
    pg.evaluate('() => window.Som.ligaAudio()')
    time.sleep(1)
    for _ in range(60):  # espera o verde
        if pg.evaluate('() => window.__jogo.estado().arvore.fase') in ('verde', 'corrida'):
            break
        time.sleep(0.1)
    pg.evaluate('() => { window.__jogo.marcha(1); window.__jogo.gas(true); }')

    A = []
    for _ in range(45):
        A.append(pg.evaluate("""() => { const e = window.__jogo.estado(), s = window.Som.estado();
            return { fps: e.fps, rpm: e.carro ? e.carro.rpm : 0, slip: e.carro ? e.carro.slip : 0,
                     pat: e.carro ? !!e.carro.patinando : false, v: e.carro ? e.carro.v : 0,
                     canto: s.canto, nivel: s.nivel }; }"""))
        time.sleep(0.1)
    print('# A largada real: fps %.1f · rpm %d · slip %.3f · v %.1f · patinando? %s · canto %.3f' % (
        max(a['fps'] for a in A), max(a['rpm'] for a in A), max(a['slip'] for a in A),
        max(a['v'] for a in A), any(a['pat'] for a in A), max(a['canto'] for a in A)), flush=True)

    # Fase B — a mesma patinagem, empurrada pela API do som. Amostra DENTRO da janela de
    # 500 ms do empurrão (ler depois disso é ler o poll do jogo, que é o que já se mediu).
    for estado in ({'patinando': 1, 'slip': 0.35}, {'patinando': 1, 'slip': 0.65}):
        pg.evaluate('(e) => window.Som.entrada(e)', estado)
        B = []
        for _ in range(14):
            B.append(pg.evaluate("""() => { const s = window.Som.estado();
                return { canto: s.canto, nivel: s.nivel, entrada: s.entrada }; }"""))
            time.sleep(0.06)
        print('# B %s -> canto máx %.3f · nivel máx %.3f · entrada no 1o quadro %s' % (
            json.dumps(estado), max(b['canto'] for b in B), max(b['nivel'] for b in B),
            json.dumps(B[0]['entrada'])), flush=True)
        time.sleep(0.6)
    print('# erros de página:', erros[:3], flush=True)
    nav.close()
