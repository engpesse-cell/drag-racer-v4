import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=busa&pista=litoral&auto=1"

async def main():
    logs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
                                          "--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        pg.on("console", lambda m: logs.append(m.text[:220]))
        pg.on("pageerror", lambda e: logs.append("ERR " + str(e)[:220]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        # gesto real (liga AudioContext)
        await pg.mouse.click(640, 400)
        await pg.wait_for_timeout(20000)
        st = await pg.evaluate("() => { const e=__jogo.estado(); return {estado:e.estado, carroId:e.carroId, som:{pronto:e.som.pronto,rodando:e.som.rodando,ctx:e.som.ctx,preMs:e.som.preMs,nivel:e.som.nivel}}; }")
        print("PRONTO", json.dumps(st))
        # larga: segura espaço (gas) e D por 2s
        await pg.keyboard.down("Space")
        await pg.keyboard.down("d")
        amostras = []
        for i in range(10):
            await pg.wait_for_timeout(700)
            d = await pg.evaluate("() => { const e=__jogo.estado(); return {e:e.estado, v:e.carro&&e.carro.v, rpm:e.carro&&e.carro.rpm, m:e.carro&&e.carro.marcha, pat:e.carro&&e.carro.patinando, emp:e.carro&&e.carro.empina, dir:e.carro&&e.carro.direcao, som:e.som&&e.som.nivel, t:e.tempo}; }")
            amostras.append(d)
        await pg.keyboard.up("d"); await pg.keyboard.up("Space")
        for a in amostras:
            print(" ", json.dumps(a))
        for l in logs:
            if any(k in l for k in ["cenario]", "fluxo", "ERR"]):
                print("LOG", l)
        await b.close()

asyncio.run(main())
