import asyncio, base64, json, os
from playwright.async_api import async_playwright
OUT="/root/lab-cru/"
async def grava(pg, ms, nome):
    b64 = await pg.evaluate("(ms) => MotorLab.grava(ms)", ms)
    if b64:
        open(OUT+nome+".webm","wb").write(base64.b64decode(b64)); print(nome, os.path.getsize(OUT+nome+".webm"))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width":1400,"height":900})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=simfreq", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.click("#bt-som"); await pg.wait_for_timeout(9000)
        for hz in (4500, 10000, 16000):
            await pg.evaluate("(hz) => MotorLab.setFreq(hz)", hz)
            await pg.wait_for_timeout(1200)
            await pg.evaluate("() => LabInercia.reset()")
            await pg.keyboard.down("Space"); await pg.wait_for_timeout(2500)
            await grava(pg, 2500, "simfreq_%d" % hz)
            await pg.keyboard.up("Space"); await pg.wait_for_timeout(500)
        print("ERROS fim")
        await b.close()
asyncio.run(main())
