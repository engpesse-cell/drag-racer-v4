#!/usr/bin/env python3
"""chk_som_turbo.py — boot do jogo no Chromium: prova que mexer no som (camadas de turbo)
não quebrou a página. Mede pageerror/console.error, estado do Som e, se o AudioContext
subir, o boost publicado em __Som.estado().turbo.
"""
import asyncio, json, sys
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8099/index.html'

async def main():
    erros, avisos = [], []
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.on('console', lambda m: avisos.append(m.type + ': ' + m.text))
        await pg.goto(URL, wait_until='load', timeout=60000)
        # o 3D e o som entram SOB DEMANDA (carrega-jogo.js): dispara igual ao botao do jogador
        await pg.evaluate("() => { if (window.Jogo && window.Jogo.carrega) window.Jogo.carrega(); }")
        await pg.wait_for_timeout(15000)
        estado = await pg.evaluate("() => { try { return window.Som ? window.Som.estado() : null; } catch(e) { return 'erro: '+e.message; } }")
        carregador = await pg.evaluate("() => (window.Jogo && window.Jogo.estado) ? window.Jogo.estado() : 'sem carregador'")
        print('carregador:', carregador)
        api = await pg.evaluate("() => ({turbo: typeof (window.Som&&window.Som.turbo), surge: typeof (window.Som&&window.Som.surge)})")
        await b.close()
    print('pageerror :', len(erros))
    for e in erros[:5]: print('   -', e[:200])
    print('console.error:', len(avisos))
    for a in avisos[:3]: print('   -', a[:160])
    print('console (todas):', len(avisos))
    for a in avisos[:8]: print('   *', a[:180])
    print('Som.estado:', json.dumps(estado, ensure_ascii=False)[:400] if estado else None)
    print('API nova  :', api)

asyncio.run(main())
