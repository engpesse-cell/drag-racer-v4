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
        await pg.mouse.click(450,300); await pg.keyboard.press("KeyM")
        for i in range(6):
            await pg.wait_for_timeout(2500)
            d=await pg.evaluate("()=>MotorLab.sondaMotor()")
            e=await pg.evaluate("()=>MotorLab.estado()")
            print("t+%2ds | IDADE DO TICK: agora %s ms, media %s ms, MAX %s ms | ticks %s | lead aplicado %s rpm | fila %s | fomes %s | ms/bloco %s" % (
                (i+1)*2.5, d.get('idadeTickMs'), d.get('idadeTickMediaMs'), d.get('idadeTickMaxMs'),
                d.get('nTick'), d.get('leadAplicado'), e.get('queued'), e.get('underruns'), d.get('ms')))
        await nav.close()
asyncio.run(main())
