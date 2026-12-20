import asyncio
from playwright.async_api import async_playwright
U = 'https://bancada.listerfy.com.br/antigo.html'
J = "() => ({livre: !!window.__LIVRE, tr: window.TRANSITO ? (TRANSITO.est.carrosVisiveis||0) : null, kmh: window.__HUD ? 1 : 0})"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1280, 'height': 720})
        await pg.goto(U, wait_until='load')
        await pg.wait_for_timeout(9000)
        await pg.get_by_text('ENTRAR', exact=False).first.click()
        await pg.wait_for_timeout(7000)
        await pg.get_by_text('PISTA LIVRE', exact=False).first.click()
        print('clique livre')
        await pg.wait_for_timeout(20000)
        t = await pg.evaluate("() => {var e=document.getElementById('carga-tela');return e?e.textContent:null}")
        print('tela', t)
        for i in range(40):
            if t and 'toque' in t.lower():
                break
            await pg.wait_for_timeout(5000)
            t = await pg.evaluate("() => {var e=document.getElementById('carga-tela');return e?e.textContent:null}")
        print('final', t)
        if t and 'toque' in t.lower():
            await pg.mouse.click(640, 360)
        await pg.wait_for_timeout(8000)
        print(await pg.evaluate(J))
        await pg.screenshot(path='qa/46_jogo_yup.png')
        await b.close()
asyncio.run(main())
