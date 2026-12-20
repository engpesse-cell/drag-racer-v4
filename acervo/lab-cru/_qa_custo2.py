import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=custo2", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.mouse.click(640,400); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(9000)
        for hz in (4500, 2000, 1200, 800):
            await pg.evaluate("(h)=>MotorLab.setFreq(h)", hz)
            await pg.wait_for_timeout(2500)
            a=await pg.evaluate("()=>MotorLab.sondaMotor()")
            await pg.wait_for_timeout(3000)
            c=await pg.evaluate("()=>MotorLab.sondaMotor()")
            e=await pg.evaluate("()=>MotorLab.estado()")
            if not (a and c): print(hz,"sem probe"); continue
            tx=(c['blocos']-a['blocos'])/3.0
            print("sim_freq %4d: %.1f blocos/s (precisa 43,1) | ms/bloco %.1f = %.0f%% do orcamento | fila %s fomes %s | underruns %s" % (
                hz, tx, c['ms'], c['ms']/23.22*100, c['fila'], c['fomes'], e['underruns']))
        await b.close()
asyncio.run(main())
