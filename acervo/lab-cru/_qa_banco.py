import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=banco", wait_until="load")
        await pg.wait_for_timeout(5000)
        print("VAZAO DO WORKER (sem som ligado, mede so es_render):")
        for hz in (4500, 2000, 1200):
            await pg.evaluate("(h)=>MotorLab.setFreq(h)", hz)
            await pg.wait_for_timeout(800)
            for rep in range(2):
                d=await pg.evaluate("()=>MotorLab.banco(4000)")
                if d: print("  sim_freq %4d rep%d: %5.1f blocos/s | precisa 43,1 | %.1f ms/bloco = %.0f%% do orcamento | %s" % (
                    hz, rep, d['porSeg'], d['msBloco'], d['msBloco']/23.22*100,
                    "OK" if d['porSeg'] >= 43.1 else "NAO SUSTENTA"))
        await b.close()
asyncio.run(main())
