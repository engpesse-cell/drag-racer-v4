import asyncio
from playwright.async_api import async_playwright
U = ('https://bancada.listerfy.com.br/antigo.html?pista=rota66'
     '&modo=livre&auto=1&carro=ferrari')
J = ("() => ({livre: !!window.__LIVRE, tela: (document.getElementById('carga-tela')||{}).textContent,"
     " transito: window.TRANSITO ? (TRANSITO.est.carrosVisiveis||0) : null,"
     " pronto: window.__pronto||null})")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1280, 'height': 720})
        await pg.goto(U, wait_until='load')
        await pg.wait_for_function("() => { var t = document.getElementById('carga-tela');"
                                   " return t && /toque/i.test(t.textContent); }", timeout=400000)
        print('CARREGOU', await pg.evaluate(J))
        await pg.mouse.click(640, 360)
        await pg.wait_for_timeout(6000)
        print('DEPOIS', await pg.evaluate(J))
        await pg.screenshot(path='qa/15_livre.png', timeout=180000)
        print('FOTO')
        await b.close()
asyncio.run(main())
