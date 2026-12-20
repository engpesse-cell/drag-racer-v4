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

        print("== DYNO MACIO (es_dyno_soft) + partida: o motor vive e oscila? ==")
        for soft in (0.5, 0.87, 1.0):
            d = await pg.evaluate("([s])=>MotorLab.partida({carga:60, thr:0.06, soft:s})", [soft])
            if not d:
                print("  soft %s: sem resposta" % soft)
                continue
            print("  soft %.2f | rpm partida %4d | depois media %4d (min %4d max %4d desvio %.1f)"
                  % (soft, d['rpmPartida'], d['rpmMedia'], d['min'], d['max'], d['desvio']))
            print("    trajetoria: %s" % d['trajetoria'])

        print("ERROS:", errs[:4])
        await nav.close()

asyncio.run(main())
