import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width":1440,"height":900})
        erros=[]
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=shot", wait_until="load")
        await pg.wait_for_timeout(3500)
        print("RODAS", json.dumps(await pg.evaluate("() => window.__lab.rodasInfo || null"), ensure_ascii=False))
        await pg.click("#bt-reset"); await pg.wait_for_timeout(200)
        await pg.keyboard.down("Space"); await pg.wait_for_timeout(2200)
        await pg.screenshot(path="/root/lab-cru/_qa_roda.png")
        await pg.keyboard.up("Space")
        print("ERROS", erros[:5])
        await b.close()
asyncio.run(main())
