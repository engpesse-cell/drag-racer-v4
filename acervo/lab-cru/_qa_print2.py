import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":678,"height":322})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(339,160); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(6000)
        await pg.keyboard.press("KeyL")   # abre painel
        await pg.wait_for_timeout(800)
        await pg.screenshot(path="/root/lab-cru/_print_som_678x322.png")
        print("painel:", await pg.evaluate("()=>document.getElementById('r_fila').textContent"))
        await b.close()
asyncio.run(main())
