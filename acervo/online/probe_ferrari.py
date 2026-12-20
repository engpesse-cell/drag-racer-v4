import asyncio, json
from playwright.async_api import async_playwright

async def um(pg, url, tag, espera=14000):
    logs = []
    pg.on("console", lambda m: logs.append(m.text[:200]))
    await pg.goto(url, wait_until="domcontentloaded", timeout=60000)
    await pg.wait_for_timeout(espera)
    print(tag, "LOGS:")
    for l in logs:
        if "MONTAGL" in l or "RODAS" in l or "404" in l or "ERR" in l or "carro" in l.lower():
            print("  ", l)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await um(pg, "https://bancada.listerfy.com.br/antigo.html?carro=ferrari&pista=rota66&auto=1", "FERRARI_CORE")
        print()
        await um(pg, "https://bancada.listerfy.com.br/_lab-inercia/index.html", "LAB_INERCIA")
        await b.close()

asyncio.run(main())
