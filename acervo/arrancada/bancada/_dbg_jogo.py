import sys, time
from playwright.sync_api import sync_playwright
URL = 'https://bancada.listerfy.com.br/_arrancada/?nc=%d' % int(time.time())
with sync_playwright() as p:
    nav = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required', '--disable-dev-shm-usage',
                                  '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader',
                                  '--enable-unsafe-swiftshader'])
    pg = nav.new_page(viewport={'width': 900, 'height': 560})
    msgs = []
    pg.on('pageerror', lambda e: msgs.append('PAGEERROR ' + str(e)[:300]))
    pg.on('console', lambda m: msgs.append(m.type.upper() + ' ' + m.text[:200]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=90000)
    time.sleep(12)
    print('titulo:', pg.title())
    print('tem __jogo:', pg.evaluate('() => typeof window.__jogo'))
    print('tem Som:', pg.evaluate('() => typeof window.Som'))
    print('tem THREE:', pg.evaluate('() => typeof window.THREE'))
    print('msg:', msgs[:12])
    nav.close()
