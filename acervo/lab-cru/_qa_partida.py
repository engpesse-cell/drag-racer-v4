import asyncio
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        nav = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await nav.new_page(viewport={"width": 900, "height": 700})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:160]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']:
                break
            await pg.wait_for_timeout(500)

        print("== PARTIDA + MOTOR SOLTO (dyno OFF) ==")
        for carga, thr in ((60, 0.06), (30, 0.06), (90, 0.10)):
            d = await pg.evaluate("([c,t])=>MotorLab.partida({carga:c, thr:t})", [carga, thr])
            if not d:
                print("  carga %s: sem resposta" % carga); continue
            print("  carga %3d N.m thr %.2f | rpm na partida %4d | depois: media %4d (min %4d max %4d desvio %.1f)"
                  % (d['carga'], thr, d['rpmPartida'], d['rpmMedia'], d['min'], d['max'], d['desvio']))
            print("    trajetoria: %s" % d['trajetoria'])

        print("ERROS:", errs[:4])
        await nav.close()

asyncio.run(main())
