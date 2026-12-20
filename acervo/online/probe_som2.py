import asyncio
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?c=corvette"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                          "--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        ruins, logs = [], []
        pg.on("response", lambda r: ruins.append(f"{r.status} {r.url[-70:]}") if r.status >= 400 else None)
        pg.on("requestfailed", lambda r: ruins.append(f"FAIL {r.url[-70:]}"))
        pg.on("console", lambda m: logs.append(m.text[:160]))
        pg.on("pageerror", lambda e: logs.append("ERRO " + str(e)[:160]))
        await pg.goto(URL, wait_until="load")

        # espera o Som do jogo subir (carrega-jogo carrega depois)
        for i in range(24):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("typeof window.Som !== 'undefined'"):
                print(f"Som apareceu em ~{i+1}s")
                break
        else:
            print("Som NUNCA apareceu")

        print("=== estado do Som ANTES da moto ===")
        print("ctx:", await pg.evaluate("(()=>{try{return window.Som.contexto?window.Som.contexto.state:'null ctx'}catch(e){return 'erro:'+e.message}})()"))
        print("pronto:", await pg.evaluate("window.Som.pronto"), "| falha:", await pg.evaluate("window.Som.falha"))
        print("pela:", await pg.evaluate("window.Som.pela"))
        print("stats:", await pg.evaluate("JSON.stringify(window.Som.stats)"))

        # entra na moto com clique real
        await pg.click("#motoBtn")
        await pg.wait_for_timeout(3000)
        est = await pg.evaluate("window.MOTO4.estado()")
        print("=== moto aberta ===", est["aberto"], "| som:", est["som"])
        print("falha agora:", await pg.evaluate("window.Som.falha"), "| pela:", await pg.evaluate("window.Som.pela"))
        print("ctx agora:", await pg.evaluate("(()=>{try{return window.Som.contexto?window.Som.contexto.state:'null ctx'}catch(e){return 'erro'}})()"))

        gas = pg.locator("[aria-label=GAS]")
        box = await gas.bounding_box()
        await pg.mouse.move(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
        await pg.mouse.down()
        rms = []
        for i in range(8):
            await pg.wait_for_timeout(350)
            r = await pg.evaluate("(()=>{try{return window.Som.rms()}catch(e){return 'x'}})()")
            e = await pg.evaluate("window.MOTO4.estado()")
            rms.append((round((i+1)*0.35,1), e["kmh"], e["rpm"], r))
        await pg.mouse.up()
        print("t kmh rpm rms")
        for l in rms: print(l)
        print("stats fim:", await pg.evaluate("JSON.stringify(window.Som.stats)"))
        print("falha fim:", await pg.evaluate("window.Som.falha"))
        print("=== 404/falhas de rede ===")
        for r in dict.fromkeys(ruins): print(r)
        print("=== console ===")
        for l in logs[-12:]: print(l)
        await b.close()

asyncio.run(main())
