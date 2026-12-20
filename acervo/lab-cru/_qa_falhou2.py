import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        await pg.wait_for_timeout(5000)
        await pg.mouse.click(640,400); await pg.wait_for_timeout(600)
        await pg.keyboard.press("KeyM")
        await pg.wait_for_timeout(10000)
        for n in range(2):
            d=await pg.evaluate("()=>MotorLab.estado()")
            print("leitura %d: falhou=%r ctx=%s blocos=%s msBlock=%s nCortes=%s rpmSim=%s" % (n, d['falhou'], d['ctx'], d['blocos'], d['msBlock'], d['nCortes'], d['rpmSim']))
            await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(3000)
        print("ERROS:", errs[:4]); await b.close()
asyncio.run(main())
