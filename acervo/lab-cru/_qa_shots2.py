import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width":1440,"height":900})
        errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=s2", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.click("#bt-som"); await pg.wait_for_timeout(5000)
        # largada limpa: acelera 3 s
        await pg.click("#bt-reset"); await pg.wait_for_timeout(200)
        await pg.keyboard.down("Space"); await pg.wait_for_timeout(3200)
        await pg.screenshot(path="/root/lab-cru/_print_lab_acel.png")
        d = await pg.evaluate("""() => ({kmh:+(LabInercia.S.v*3.6).toFixed(0), rpm:Math.round(LabInercia.S.wMot*60/(2*Math.PI)),
            marcha:LabInercia.S.marcha, theta:+(LabInercia.S.theta*57.3).toFixed(1), comb:+LabInercia.S.fuelL.toFixed(1),
            som:window.MotorLab?MotorLab.estado():null})""")
        print("ACEL", json.dumps(d, ensure_ascii=False))
        await pg.keyboard.up("Space")
        # burnout: B + espaço
        await pg.click("#bt-reset"); await pg.wait_for_timeout(200)
        await pg.keyboard.down("KeyB"); await pg.keyboard.down("Space"); await pg.wait_for_timeout(3000)
        await pg.screenshot(path="/root/lab-cru/_print_lab_burnout.png")
        print("ERROS", errs[:4])
        await b.close()
asyncio.run(main())
