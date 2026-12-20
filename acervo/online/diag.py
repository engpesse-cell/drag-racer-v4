import asyncio
from playwright.async_api import async_playwright
U = 'https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1280, 'height': 720})
        er = []
        pg.on('pageerror', lambda e: er.append(str(e)[:200]))
        pg.on('response', lambda r: er.append('HTTP %d %s' % (r.status, r.url)) if r.status >= 400 else None)
        await pg.goto(U, wait_until='load')
        await pg.wait_for_timeout(45000)
        await pg.screenshot(path='qa/30_estado.png')
        print('HTML', (await pg.evaluate("() => document.body.innerText.slice(0,120)")))
        print('ERROS', er[:6])
        await b.close()
asyncio.run(main())
