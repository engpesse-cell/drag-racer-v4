import asyncio
from playwright.async_api import async_playwright

URL = "http://127.0.0.1:8901/_teste/lab-camera.html?carro=/models/ferrari.glb&rival=/models/ferrari.glb&comp=4.53"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        pg = await b.new_page(viewport={"width": 640, "height": 360})
        pg.on("console", lambda m: print("CONSOLE", m.type, m.text[:200]))
        pg.on("pageerror", lambda e: print("PAGEERROR", str(e)[:300]))
        pg.on("requestfailed", lambda r: print("REQFAIL", r.url[:120], r.failure))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
        await pg.wait_for_timeout(60000)
        st = await pg.evaluate("""() => ({
          pronto: window.__pronto,
          carro: carroJog.pronto, rival: carroAdv.pronto,
          caixa: carroJog.caixa ? 'sim' : 'nao',
          carroUrl: window.__CARRO || '(default)',
          telas: document.querySelectorAll('canvas').length
        })""")
        print(st)
        await b.close()

asyncio.run(main())
