import asyncio
from playwright.async_api import async_playwright
U = 'https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1280, 'height': 720})
        await pg.goto(U, wait_until='load')
        await pg.wait_for_function("() => { var t = document.getElementById('carga-tela');"
                                  " return !!t && /toque/i.test(t.textContent); }", timeout=600000)
        await pg.mouse.click(640, 360)
        await pg.wait_for_timeout(3000)
        await pg.keyboard.press('v')
        await pg.wait_for_timeout(3000)
        await pg.screenshot(path='qa/23_full.png')
        print('FOTO')
        await b.close()
asyncio.run(main())
