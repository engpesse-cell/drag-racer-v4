import asyncio
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?c=corvette"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                          "--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        logs = []
        pg.on("console", lambda m: logs.append(m.text[:140]))
        pg.on("pageerror", lambda e: logs.append("ERRO " + str(e)[:140]))
        await pg.goto(URL, wait_until="load")
        await pg.wait_for_timeout(4000)

        print("Som existe:", await pg.evaluate("typeof window.Som"))
        # clique REAL no botao = gesto de usuario, igual ao que o dono faz
        await pg.click("#motoBtn")
        await pg.wait_for_timeout(2500)

        est = await pg.evaluate("window.MOTO4.estado()")
        print("aberto:", est["aberto"], "| som:", est["som"], "| pela:", est.get("somPela"))
        print("ctx:", await pg.evaluate("window.Som.contexto ? window.Som.contexto.state : 'sem ctx'"))
        print("pronto:", await pg.evaluate("window.Som.pronto"), "| falha:", await pg.evaluate("window.Som.falha"))
        print("info:", await pg.evaluate("JSON.stringify(window.Som.info||null)")[:200])
        print("pela(motor):", await pg.evaluate("window.Som.pela"))
        print("stats:", await pg.evaluate("JSON.stringify(window.Som.stats||null)")[:200])

        # acelera de verdade e mede o que sai pelo no de audio
        gas = pg.locator("[aria-label=GAS]")
        box = await gas.bounding_box()
        await pg.mouse.move(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
        await pg.mouse.down()
        rms = []
        for i in range(8):
            await pg.wait_for_timeout(350)
            r = await pg.evaluate("window.Som.rms ? window.Som.rms() : -1")
            e = await pg.evaluate("window.MOTO4.estado()")
            rms.append((round((i+1)*0.35,1), e["kmh"], e["rpm"], r))
        await pg.mouse.up()
        print("t  kmh  rpm  rms")
        for l in rms: print(l)
        print("ctx no fim:", await pg.evaluate("window.Som.contexto ? window.Som.contexto.state : 'sem ctx'"))
        print("logs:", [l for l in logs if 'som' in l.lower() or 'moto' in l.lower() or 'ERRO' in l][:6])
        await b.close()

asyncio.run(main())
