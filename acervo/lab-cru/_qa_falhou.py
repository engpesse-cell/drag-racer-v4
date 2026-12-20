import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        await pg.wait_for_timeout(5000)
        # simula o fluxo do dono: clica na cena (gesto) e liga o som
        await pg.mouse.click(640, 400); await pg.wait_for_timeout(800)
        await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(9000)
        d1=await pg.evaluate("()=>{const d=MotorLab.diag();return {pronto:d.pronto,falhou:d.falhou,ctx:d.ctx,blocos:d.blocos,nCortes:d.nCortes,rpmSim:d.rpmSim}}")
        print("1a leitura:", json.dumps(d1, ensure_ascii=False))
        # aperta M de novo (troca modo) e M outra vez: nao pode falhar
        await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(2500)
        await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(2500)
        d2=await pg.evaluate("()=>{const d=MotorLab.diag();return {falhou:d.falhou,ctx:d.ctx,blocos:d.blocos,nCortes:d.nCortes,modo:d.modo}}")
        print("depois de 2 trocas:", json.dumps(d2, ensure_ascii=False))
        print("ERROS JS:", errs[:5])
        await b.close()
asyncio.run(main())
