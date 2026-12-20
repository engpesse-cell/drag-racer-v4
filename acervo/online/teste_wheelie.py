import asyncio
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?c=corvette"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(URL, wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.evaluate("window.MOTO4.abre()")
        await pg.wait_for_timeout(1200)
        # largada de verdade no pedal GAS da tela
        gas = pg.locator("[aria-label=GAS]")
        box = await gas.bounding_box()
        await pg.mouse.move(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
        await pg.mouse.down()
        linha = []
        for i in range(14):
            await pg.wait_for_timeout(200)
            e = await pg.evaluate("window.MOTO4.estado()")
            linha.append((round((i+1)*0.2,1), e["kmh"], e["marcha"], round(e["pitch"],3)))
        await pg.mouse.up()
        print("t  kmh  marcha  pitch(wheelie)")
        for l in linha: print(l)
        print("pitch maximo:", max(l[3] for l in linha), "rad")
        await b.close()

asyncio.run(main())
