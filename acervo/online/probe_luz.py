import asyncio
from playwright.async_api import async_playwright
U = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(U, wait_until="domcontentloaded")
        await pg.wait_for_timeout(45000)
        await pg.evaluate("() => window.dispatchEvent(new KeyboardEvent('keydown', {key:' ', code:'Space'}))")
        await pg.wait_for_timeout(9000)
        hud = await pg.evaluate("() => (document.querySelector('#hud')||{}).textContent || ''")
        print("HUD", " ".join(hud.split())[:220])
        await pg.screenshot(path="/root/bancada-online/qa/luz_gamer.png", timeout=120000)
        await pg.evaluate("() => { window.Post = undefined; }")
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path="/root/bancada-online/qa/luz_sem.png", timeout=120000)
        await b.close()
asyncio.run(main())
