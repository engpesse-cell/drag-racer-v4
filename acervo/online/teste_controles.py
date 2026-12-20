import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?c=corvette"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)))
        await pg.goto(URL, wait_until="load")
        await pg.wait_for_timeout(4000)

        # entra no modo moto pelo botao da tela
        await pg.evaluate("window.MOTO4 && window.MOTO4.abre && window.MOTO4.abre()")
        await pg.wait_for_timeout(2500)
        est = await pg.evaluate("window.MOTO4.estado()")
        print("aberto:", est.get("aberto"), "| versao script:",
              await pg.evaluate("[...document.scripts].filter(s=>/moto-v4/.test(s.src)).map(s=>s.src)[0]"))

        # os pedais existem e estao visiveis?
        ped = await pg.evaluate("""() => [...document.querySelectorAll('[role=button][aria-label]')]
            .filter(e => /GAS|FREIO/.test(e.getAttribute('aria-label')))
            .map(e => ({rot: e.getAttribute('aria-label'), vis: getComputedStyle(e).display,
                        r: e.getBoundingClientRect().left + ',' + e.getBoundingClientRect().top}))""")
        print("pedais:", ped)

        # acelera segurando o pedal GAS com o mouse (igual trackpad: pointerdown/up)
        gas = pg.locator("[aria-label=GAS]")
        box = await gas.bounding_box()
        await pg.mouse.move(box["x"] + box["width"]/2, box["y"] + box["height"]/2)
        await pg.mouse.down()
        amostras = []
        for i in range(10):
            await pg.wait_for_timeout(300)
            e = await pg.evaluate("window.MOTO4.estado()")
            amostras.append((round((i+1)*0.3, 1), e.get("kmh"), e.get("marcha"), e.get("rpm")))
        await pg.mouse.up()
        print("kmh segurando GAS:", amostras)

        # inclinar: clicar e segurar na zona direita da tela
        await pg.mouse.move(1180, 400)
        await pg.mouse.down()
        leans = []
        for i in range(6):
            await pg.wait_for_timeout(250)
            e = await pg.evaluate("window.MOTO4.estado()")
            leans.append(round(e.get("lean") or 0, 2))
        await pg.mouse.up()
        print("lean clicando na faixa direita:", leans)

        # soltar o gas: a moto tem de perder velocidade
        await pg.wait_for_timeout(1500)
        e = await pg.evaluate("window.MOTO4.estado()")
        print("depois de soltar:", e.get("kmh"), "km/h | pedal:", e.get("pedal"))
        print("erros JS:", erros[:3])
        await pg.screenshot(path="/tmp/controles.png")
        await b.close()

asyncio.run(main())
