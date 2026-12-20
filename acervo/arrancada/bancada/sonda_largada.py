#!/usr/bin/env python3
"""sonda_largada.py — por que a largada nao acontece no 3D. Só leitura, uma passada."""
import json, time
from playwright.sync_api import sync_playwright

URL = 'https://bancada.listerfy.com.br/_arrancada/?nc=%d' % int(time.time())
with sync_playwright() as p:
    nav = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required',
                                  '--disable-dev-shm-usage', '--no-sandbox',
                                  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = nav.new_page(viewport={'width': 800, 'height': 500})
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)[:300]))
    pg.on('console', lambda m: erros.append('CONSOLE ' + m.text[:200]) if m.type == 'error' else None)
    pg.goto(URL, wait_until='domcontentloaded', timeout=90000)
    pg.wait_for_function('window.__jogo && window.Som', timeout=90000)
    time.sleep(2)
    print('estado inicial:', pg.evaluate('() => window.__jogo.estado().estado'), flush=True)
    print('civic tem?', pg.evaluate("() => (window.__jogo.catalogo().find(c=>c.id==='civic')||{}).tem"), flush=True)
    pg.mouse.click(400, 250); time.sleep(0.8)
    print('apos clique: estado', pg.evaluate('() => window.__jogo.estado().estado'), flush=True)
    pg.evaluate("() => window.__jogo.escolhe('civic')"); time.sleep(2.5)
    e = pg.evaluate('() => window.__jogo.estado()')
    print('apos escolhe: estado', e['estado'], '| carro', json.dumps(e['carro']), '| arvore', json.dumps(e['arvore']['fase']), flush=True)
    pg.evaluate('() => window.Som.ligaAudio()'); time.sleep(2)
    print('som:', json.dumps(pg.evaluate('() => window.Som.estado()'), ensure_ascii=False), flush=True)
    print('erros:', erros[:5], flush=True)
    nav.close()
