import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1200,"height":950})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(600,300); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(5000)
        await pg.evaluate("()=>{const c=document.getElementById('lab-ctrl'); if(c) c.classList.add('aberto');}")
        await pg.evaluate("()=>{const a=document.getElementById('sp-auto'); if(a) a.click();}")
        await pg.wait_for_timeout(9000)
        el=await pg.query_selector("#som-painel")
        if el: await el.screenshot(path="/root/lab-cru/_print_painel_som_el.png")
        print("leitura:", await pg.evaluate("()=>document.getElementById('sp-leit').textContent"))
        print("aparelho:", await pg.evaluate("()=>document.getElementById('sp-aparelho').textContent"))
        await b.close()
asyncio.run(main())
