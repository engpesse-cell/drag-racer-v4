import asyncio
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?c=corvette"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:160]))
        await pg.goto(URL, wait_until="load")
        await pg.wait_for_timeout(3500)
        await pg.click("#motoBtn")
        await pg.wait_for_timeout(2500)
        gas = pg.locator("[aria-label=GAS]")
        box = await gas.bounding_box()
        await pg.mouse.move(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
        await pg.mouse.down()
        await pg.wait_for_timeout(6000)
        e = await pg.evaluate("window.MOTO4.estado()")
        op = await pg.evaluate("(()=>{var d=document.querySelector('div[aria-hidden=true]');return d?d.style.opacity:'-'})()")
        print("kmh", e["kmh"], "fps", round(e["fps"],1), "opacidade linhas", op)
        await pg.screenshot(path="/tmp/cena66_vel.png")
        await pg.mouse.up()
        # confere que o cenario se moveu (props nao devem estar congelados)
        xs = await pg.evaluate("(()=>{return window.MOTO4.cena().children.length})()")
        print("objetos na cena:", xs)
        print("erros:", erros[:4])
        await b.close()

asyncio.run(main())
