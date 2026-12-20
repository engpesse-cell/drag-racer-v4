import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        nav=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await nav.new_page(viewport={"width":900,"height":700})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        for de,para in ((900,5000),(900,9000),(3000,9000)):
            d=await pg.evaluate("([a,b])=>MotorLab.servo(a,b)", [de,para])
            if not d: print("sem resposta"); continue
            print("degrado %d -> %d rpm | 63%% em %s ms | 90%% em %s ms | trajetoria: %s" % (
                de, para, d['ms63'], d['ms90'], d['traj'][:16]))
        await nav.close()
asyncio.run(main())
