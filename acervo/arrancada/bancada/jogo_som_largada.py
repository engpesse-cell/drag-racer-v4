#!/usr/bin/env python3
"""jogo_som_largada.py — a largada de verdade no 3D: patinagem -> canto do pneu no worklet.

O jogo_som_vivo.py apertava o gás ainda na árvore (fase 'pre'), então o carro só
subia giro parado. Aqui: espera o VERDE, aí solta o gás e amostra slip/v/canto.
Mede no navegador real (three.js + pista); números no stdout.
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
    st = pg.evaluate('() => window.__jogo.estado().estado')
    if st != 'largada':
        # carro trancado: `prepara` sai sem largar (era o motivo do teste anterior morrer
        # em rpm 0). Na QA eu compro o carro com credito de teste e largo de novo.
        print('# %s trancado (estado %s) — creditando e comprando' % (cid, st), flush=True)
        pg.evaluate('() => window.__jogo.credito(9999999)')
        print('# compra:', json.dumps(pg.evaluate('(id) => window.__jogo.compra(id)', cid), ensure_ascii=False), flush=True)
        pg.evaluate('(id) => window.__jogo.escolhe(id)', cid)
        st = pg.evaluate('() => window.__jogo.estado().estado')
    print('# estado apos escolhe:', st, flush=True)
    for _ in range(80):
        s = pg.evaluate('() => window.Som.estado()')
        if s.get('pronto') and s.get('rodando'):
            break
        time.sleep(0.25)
    pg.evaluate('() => window.Som.ligaAudio()')
    print('# som:', json.dumps(pg.evaluate('() => window.Som.estado()'), ensure_ascii=False), flush=True)

    # espera o verde da árvore (fase 'verde'/'corrida') antes de soltar o gás
    fases = []
    for _ in range(80):
        f = pg.evaluate('() => window.__jogo.estado().arvore.fase')
        fases.append(f)
        if f in ('verde', 'corrida'):
            break
        time.sleep(0.1)
    print('# fases da árvore antes do gas:', sorted(set(fases)), flush=True)
    pg.evaluate('() => { window.__jogo.marcha(1); window.__jogo.gas(true); }')

    amostras = []
    for _ in range(90):
        amostras.append(pg.evaluate("""() => {
            const e = window.__jogo.estado(), s = window.Som.estado();
            return { fase: e.arvore.fase, rpm: e.carro ? e.carro.rpm : 0, marcha: e.carro ? e.carro.marcha : 0,
                     patinando: e.carro ? e.carro.patinando : false,
                     slip: e.carro ? e.carro.slip : 0, v: e.carro ? e.carro.v : 0,
                     entrada: s.entrada, canto: s.canto, torcida: s.torcida,
                     nivel: s.nivel, perdidos: s.perdidos, fila: s.fila };
        }"""))
        time.sleep(0.1)
    nav.close()

pat = [a for a in amostras if a['patinando'] or (a['slip'] or 0) > 0.25]
print('# amostras %d · com patinagem %d' % (len(amostras), len(pat)))
print('# rpm máx %d · slip máx %.3f · v máx %.1f m/s · marcha %d' % (
    max(a['rpm'] for a in amostras), max((a['slip'] or 0) for a in amostras),
    max(a['v'] for a in amostras), amostras[-1]['marcha']))
print('# canto máx %.3f · torcida máx %.3f · nível máx %.3f' % (
    max(a['canto'] for a in amostras), max(a['torcida'] for a in amostras), max(a['nivel'] for a in amostras)))
print('# entrada vista pelo som:', sorted({(a['entrada'] or {}).get('fase', '?') for a in amostras}),
      'slip', round(max((a['entrada'] or {}).get('slip', 0) for a in amostras), 3),
      'patinando?', any((a['entrada'] or {}).get('patinando') for a in amostras))
print('# perdidos final', amostras[-1]['perdidos'], '· fila final', amostras[-1]['fila'])
print('# erros de página:', erros[:3])
