import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=banco2", wait_until="load")
        for _ in range(40):
            e=await pg.evaluate("()=>MotorLab.estado()")
            if e.get('pronto'): break
            await pg.wait_for_timeout(500)
        print("pronto:", (await pg.evaluate("()=>MotorLab.estado()"))['pronto'])
        print("VAZAO DO WORKER (es_render puro):")
        for hz in (4500, 3000, 2000, 1200):
            await pg.evaluate("(h)=>MotorLab.setFreq(h)", hz)
            await pg.wait_for_timeout(700)
            d=await pg.evaluate("()=>MotorLab.banco(3000)")
            if not d: print("  sim_freq %4d: sem resposta"%hz); continue
            print("  sim_freq %4d: %6.1f blocos/s (precisa 43,1) | %.1f ms/bloco = %3.0f%% | %s" % (
                hz, d['porSeg'], d['msBloco'], d['msBloco']/23.22*100, "OK" if d['porSeg']>=43.1 else "NAO SUSTENTA"))
        await b.close()
asyncio.run(main())
