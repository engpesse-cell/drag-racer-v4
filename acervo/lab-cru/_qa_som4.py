import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width":1440,"height":900})
        erros=[]
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        pg.on("console", lambda m: erros.append("CONSOLE "+m.text[:200]) if m.type=="error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=som4", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.click("#bt-som")
        await pg.wait_for_timeout(9000)
        print("DIAG", json.dumps(await pg.evaluate("() => window.MotorLab.diag()"), ensure_ascii=False))
        print("ESTADO", json.dumps(await pg.evaluate("() => window.MotorLab.estado()"), ensure_ascii=False)[:600])
        # acelera e confirma que o rpm do engine_sim segue o alvo
        await pg.keyboard.down("Space"); await pg.wait_for_timeout(2500)
        e = await pg.evaluate("() => ({alvo: LabInercia.S.rpmAlvo|0, rpmSim: MotorLab.estado().rpmSim, blocos: MotorLab.estado().blocos, modo: MotorLab.estado().modo})")
        await pg.keyboard.up("Space")
        print("SEGUINDO", json.dumps(e, ensure_ascii=False))
        print("ERROS", erros[:6])
        await pg.screenshot(path="/root/lab-cru/_print_som4.png")
        await b.close()
asyncio.run(main())
