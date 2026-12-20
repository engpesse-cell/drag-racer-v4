import asyncio, base64, os
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=demo", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.keyboard.press("KeyM")
        await pg.wait_for_timeout(11000)
        for modo in ("cru", "notebook"):
            await pg.evaluate("(m) => MotorLab.setModoAudio(m)", modo)
            await pg.wait_for_timeout(1200)
            # arrancada: larga em 1ª e vai até perto do corte, depois solta
            await pg.evaluate("() => { LabInercia.reset(); LabInercia.ent.pedal = 0; }")
            await pg.wait_for_timeout(1500)                 # lenta
            grav = asyncio.create_task(pg.evaluate("() => MotorLab.grava(6500)"))
            await pg.wait_for_timeout(300)
            await pg.keyboard.down("Space")
            await pg.wait_for_timeout(4200)
            await pg.keyboard.up("Space")
            await pg.wait_for_timeout(2200)
            b64 = await grav
            p = "/root/lab-cru/demo_%s.webm" % modo
            if b64:
                open(p, "wb").write(base64.b64decode(b64))
                print(modo, os.path.getsize(p), "bytes")
            await pg.wait_for_timeout(500)
        await b.close()

asyncio.run(main())
