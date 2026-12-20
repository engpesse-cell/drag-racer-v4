#!/usr/bin/env python3
"""_dbg_mobile.py — por que a pagina nao entrega __jogo no viewport de celular."""
import time
from playwright.sync_api import sync_playwright

URL = 'https://bancada.listerfy.com.br/?nc=%d' % int(time.time())

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader',
                                  '--enable-unsafe-swiftshader'])
    ctx = nav.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    msgs = []
    pg.on('console', lambda m: msgs.append(('console', m.type, m.text[:160])))
    pg.on('pageerror', lambda e: msgs.append(('erro', '', str(e)[:200])))
    pg.on('requestfailed', lambda r: msgs.append(('req', r.url.split('/')[-1], str(r.failure)[:80])))
    t0 = time.time()
    pg.goto(URL, wait_until='domcontentloaded', timeout=90000)
    for i in range(12):
        pg.wait_for_timeout(2000)
        s = pg.evaluate("() => ({ jogo: typeof window.__jogo, som: typeof window.Som, "
                        "three: typeof window.THREE, canvas: !!document.querySelector('canvas'), "
                        "txt: (document.body.innerText||'').slice(0,80) })")
        print('%5.1fs %s' % (time.time() - t0, s))
        if s['jogo'] == 'object':
            break
    print('--- eventos ---')
    for m in msgs[:15]:
        print(m)
    pg.screenshot(path='/root/arrancada/bancada/_dbg_mobile.png')
    nav.close()
