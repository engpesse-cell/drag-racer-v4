import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=busa&pista=rota66&auto=1"

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--disable-dev-shm-usage"])
        ctx = await br.new_context(viewport={"width": 900, "height": 560})
        pg = await ctx.new_page()
        await pg.goto(URL, wait_until="domcontentloaded", timeout=45000)
        for _ in range(70):
            if await pg.evaluate("() => !!(window.__jogo && window.__jogo.estado().carro)"): break
            await pg.wait_for_timeout(400)
        await pg.evaluate("() => { window.__f = 0; (function l(){ window.__f++; requestAnimationFrame(l); })(); }")
        for i in range(6):
            await pg.wait_for_timeout(1000)
            d = await pg.evaluate("""() => ({f: window.__f, arvT: window.__jogo.estado().arvore.t,
                 fps: window.__jogo.estado().fps, estado: window.__jogo.estado().estado,
                 hidden: document.hidden, vis: document.visibilityState,
                 load: document.readyState})""")
            print(i, json.dumps(d))
        await br.close()

asyncio.run(main())
