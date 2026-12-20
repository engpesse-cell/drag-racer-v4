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

        print("== MOTOR SOLTO (dyno OFF) + carga de freio: onde assenta e quanto oscila ==")
        d = await pg.evaluate("()=>MotorLab.natural({thr:0.06, cargas:[0,15,30,45,60,90]})")
        for r in (d or {}).get('resultados', []):
            print("  carga %3d N.m -> rpm %4d (min %4d max %4d, desvio %5.1f) torque %4d" % (
                r['carga'], r['rpm'], r['min'], r['max'], r['sd'], r['torqueNm']))

        print("== EMBREAGEM como variavel (carga 30) ==")
        e = await pg.evaluate("()=>MotorLab.embreagem({thr:0.06, carga:30})")
        for r in (e or {}).get('resultados', []):
            print("  embreagem %.2f -> rpm %4d torque %4d N.m" % (r['embreagem'], r['rpm'], r['torqueNm']))

        print("ERROS:", errs[:4])
        await nav.close()

asyncio.run(main())
