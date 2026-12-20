import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":678,"height":322})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:160]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(339,160); await pg.keyboard.press("KeyM")
        for i in range(5):
            await pg.wait_for_timeout(3000)
            d=await pg.evaluate("()=>MotorLab.sondaMotor()")
            e=await pg.evaluate("()=>MotorLab.estado()")
            print("t+%2ds alvo %s blocos (%.0f ms) | fomes %s underruns %s adaptou %s | painel %s" % (
                (i+1)*3, d['alvoFila'], d['alvoFila']*11.61, d['fomes'], e['underruns'], d['adaptou'],
                await pg.evaluate("()=>document.getElementById('r_fila').textContent")))
        print("ERROS:", errs[:4]); await b.close()
asyncio.run(main())
