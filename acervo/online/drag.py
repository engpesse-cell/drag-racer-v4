import asyncio
from playwright.async_api import async_playwright
U = 'https://bancada.listerfy.com.br/antigo.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1280, 'height': 720})
        await pg.goto(U, wait_until='load')
        await pg.wait_for_timeout(6000)
        await pg.get_by_text('ENTRAR', exact=False).first.click()
        await pg.wait_for_timeout(4000)
        await pg.get_by_text('PISTA', exact=False).first.click()
        await pg.wait_for_timeout(4000)
        try:
            await pg.wait_for_function("() => { var t = document.getElementById('carga-tela'); return !!t && /toque/i.test(t.textContent); }", timeout=200000)
            print('tela ok')
            await pg.mouse.click(640, 400)
        except Exception as e:
            print('sem toque', str(e)[:60])
        await pg.wait_for_timeout(3500)
        await pg.screenshot(path='qa/48_predepois.png')
        print(await pg.evaluate("() => ({p: window.__pronto||null, l: !!window.__LIVRE})"))
        await b.close()
asyncio.run(main())
