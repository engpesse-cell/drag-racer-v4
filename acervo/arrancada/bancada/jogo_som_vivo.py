#!/usr/bin/env python3
"""jogo_som_vivo.py — o jogo real (3D, pista) com o som novo: integração e pneu.

Prova que, no jogo de verdade:
  · som.js sobe o som-worklet (pela = 'som-worklet'), sem erro de página;
  · o poller lê window.__jogo.estado() e o canto do pneu reage a s.patinando/s.slip;
  · a árvore dispara e o verde chega ao worklet.
Mede no navegador; números no stdout.
"""
import json, sys, time
from playwright.sync_api import sync_playwright

URL = 'https://bancada.listerfy.com.br/_arrancada/?nc=%d' % int(time.time())
cid = sys.argv[1] if len(sys.argv) > 1 else 'civic'

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required',
                                  '--disable-dev-shm-usage', '--no-sandbox',
                                  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = nav.new_page(viewport={'width': 900, 'height': 560})
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)[:200]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=90000)
    pg.wait_for_function('window.__jogo && window.Som', timeout=90000)
    print('# jogo pronto', flush=True)
    pg.mouse.click(450, 300)
    time.sleep(1)
    pg.evaluate('(id) => window.__jogo.escolhe(id)', cid)
    for _ in range(80):
        s = pg.evaluate('() => window.Som.estado()')
        if s.get('pronto') and s.get('rodando'):
            break
        time.sleep(0.25)
    # a garagem cobre o canvas; no jogo o áudio acorda no clique do HUD. Na QA chamamos
    # ligaAudio direto — o que se quer provar aqui é o poller e o pneu, não o gesto.
    pg.evaluate('() => window.Som.ligaAudio()')
    time.sleep(1.5)
    print('# som:', json.dumps(pg.evaluate('() => window.Som.estado()'), ensure_ascii=False), flush=True)
    pg.evaluate('() => window.__jogo.gas(true)')
    amostras = []
    for _ in range(90):
        amostras.append(pg.evaluate("""() => {
            const e = window.__jogo.estado(), s = window.Som.estado();
            return { fase: e.arvore.fase, rpm: e.carro ? e.carro.rpm : 0,
                     patinando: e.carro ? e.carro.patinando : false,
                     slip: e.carro ? e.carro.slip : 0, v: e.carro ? e.carro.v : 0,
                     entrada: s.entrada, canto: s.canto, torcida: s.torcida,
                     nivel: s.nivel, perdidos: s.perdidos, fila: s.fila };
        }"""))
        time.sleep(0.1)
    nav.close()

pat = [a for a in amostras if a['patinando'] or (a['slip'] or 0) > 0.25]
print('# amostras %d · com patinagem %d' % (len(amostras), len(pat)))
print('# rpm máx %d · slip máx %.3f · v máx %.1f m/s' % (
    max(a['rpm'] for a in amostras), max((a['slip'] or 0) for a in amostras), max(a['v'] for a in amostras)))
print('# canto máx %.3f · torcida máx %.3f · nível máx %.3f' % (
    max(a['canto'] for a in amostras), max(a['torcida'] for a in amostras), max(a['nivel'] for a in amostras)))
print('# fases vistas:', sorted({a['fase'] for a in amostras}))
print('# entrada vista pelo som (fase/slip/patinando):',
      sorted({(a['entrada'] or {}).get('fase', '?') for a in amostras}),
      round(max((a['entrada'] or {}).get('slip', 0) for a in amostras), 3),
      any((a['entrada'] or {}).get('patinando') for a in amostras))
print('# perdidos final', amostras[-1]['perdidos'], '· fila final', amostras[-1]['fila'])
print('# erros de página:', erros[:3])
