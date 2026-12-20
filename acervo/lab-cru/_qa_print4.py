import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":678,"height":322})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(339,160); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(7000)
        r=await pg.evaluate("()=>{const e=document.getElementById('som-saude'); const b=e.getBoundingClientRect(); return {txt:e.textContent,x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height),cls:e.className}}")
        print("SELO NA TELA:", r)
        await pg.screenshot(path="/root/lab-cru/_print_selo_som.png")
        print("ERROS:", errs[:4])
        await b.close()
asyncio.run(main())
