import asyncio
from playwright.async_api import async_playwright
U='https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await b.new_page()
        await pg.goto(U,wait_until="load")
        await pg.wait_for_timeout(90000)
        print(await pg.evaluate("() => ({d: window.__defeitos||null, cena: !!window.__cena})"))
        await pg.mouse.click(640,360)
        await pg.wait_for_timeout(4000)
        await pg.screenshot(path="qa/10_defeitos.png",timeout=180000)
        print("FOTO")
        await b.close()
asyncio.run(main())
