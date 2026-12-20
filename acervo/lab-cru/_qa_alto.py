import asyncio, base64, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width":1280,"height":800})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=alto", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(11000)
        await pg.evaluate("() => MotorLab.setModoAudio('cru')")
        # neutro + giro alto sustentado pelo pedal (o motor sobe sozinho no neutro até o corte)
        await pg.evaluate("() => { LabInercia.reset(); LabInercia.neutro(); LabInercia.ent.pedal = 1; }")
        await pg.wait_for_timeout(2500)
        rpm = await pg.evaluate("() => ({alvo: Math.round(LabInercia.S.rpmAlvo), sim: MotorLab.estado().rpmSim})")
        b64 = await pg.evaluate("() => MotorLab.grava(3000)")
        open("/root/lab-cru/demo_alto.webm","wb").write(base64.b64decode(b64))
        print("gravado alto", os.path.getsize("/root/lab-cru/demo_alto.webm"), "rpm", rpm)
        await b.close()
asyncio.run(main())
