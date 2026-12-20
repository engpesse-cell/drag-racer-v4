import asyncio
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?c=corvette"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(URL, wait_until="load")
        await pg.wait_for_timeout(3500)
        await pg.click("#motoBtn")
        await pg.wait_for_timeout(2000)
        # teleporta a moto para uma velocidade alta via gas mantido
        await pg.keyboard.down("w")
        await pg.wait_for_timeout(9000)
        e = await pg.evaluate("window.MOTO4.estado()")
        print("kmh", e["kmh"], "fps", round(e["fps"],1), "lean", e.get("lean"), "pitch", e.get("pitch"))
        await pg.screenshot(path="/tmp/rota66_a.png")
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path="/tmp/rota66_b.png")
        await pg.keyboard.up("w")
        await b.close()

asyncio.run(main())
