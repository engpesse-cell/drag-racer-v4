import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=block", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        # mede a vazao com o BLOCK atual (1024)
        d=await pg.evaluate("()=>MotorLab.banco(3000)")
        e=await pg.evaluate("()=>MotorLab.estado()")
        print("BLOCK %s (%.2f ms/bloco) | precisa %.1f blocos/s | medido %s blocos/s | ms %.1f" % (
            e['blocoMotor'], 512/44100*1000, 44100/e['blocoMotor'], d['porSeg'], d['msBloco']))
        await b.close()
asyncio.run(main())
