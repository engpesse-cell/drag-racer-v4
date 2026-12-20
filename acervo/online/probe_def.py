import asyncio
from playwright.async_api import async_playwright
U="https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await b.new_page(viewport={"width":1100,"height":620})
        await pg.goto(U,wait_until="load")
        await pg.wait_for_selector("#carga-tela",timeout=280000)
        await pg.wait_for_function("() => { const d=document.getElementById(\"carga-tela\"); return !d || d.textContent.indexOf(\"toque\")>=0; }",timeout=300000)
        await pg.mouse.click(550,310)
        await pg.wait_for_timeout(3000)
        await pg.evaluate("() => { window.Cameras.usa(\"perseguidor\"); }")
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path="/root/bancada-online/qa/16_ferrari_certo.png",timeout=180000)
        print("OK")
        await b.close()
asyncio.run(main())
