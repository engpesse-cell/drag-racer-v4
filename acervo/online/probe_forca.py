import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=busa&pista=rota66&auto=1"

async def main():
    erros = []
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--disable-dev-shm-usage"])
        ctx = await br.new_context(viewport={"width": 900, "height": 560})
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: erros.append(str(e)[:160]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=45000)
        for _ in range(70):
            if await pg.evaluate("() => !!(window.__jogo && window.__jogo.estado().carro)"): break
            await pg.wait_for_timeout(400)
        for _ in range(60):
            s = await pg.evaluate("() => window.__jogo.estado().estado")
            if s == "corrida": break
            await pg.wait_for_timeout(300)
        await pg.click("body", position={"x": 450, "y": 280})
        await pg.keyboard.down(" ")
        for i in range(8):
            await pg.wait_for_timeout(800)
            s = await pg.evaluate("""() => { const s=window.__jogo.estado();
              return {t:s.tempo, e:s.estado, v:s.carro.v, rpm:s.carro.rpm, m:s.carro.marcha,
                      Fx:s.carro.Fx, Fz:s.carro.Fz, ax:s.carro.ax, wRoda:s.carro.wRoda,
                      slip:s.carro.slip, pat:s.carro.patinando, emp:s.carro.empina, gas:s.entradas.gas, fps:s.fps}; }""")
            print(i, json.dumps(s))
        await pg.keyboard.up(" ")
        print("ERROS:", erros[:5] or "nenhum")
        await br.close()

asyncio.run(main())
