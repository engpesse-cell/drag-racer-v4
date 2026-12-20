import asyncio, json, sys
from playwright.async_api import async_playwright
CAR = sys.argv[1] if len(sys.argv) > 1 else "busa"
U = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=" + CAR
E = """() => !!(window.__esperaProntidao && Object.keys(window.__pivosPorCarro||{}).length>=2)"""
J = """() => ({
  espera: window.__esperaProntidao || null,
  rodas: window.__rodasPorCarro || null,
  pivos: window.__pivosPorCarro || null,
  hud: (document.querySelector('#hud')||{}).textContent||'',
})"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--no-sandbox"])
        pg = await b.new_page(viewport={"width":1100,"height":700})
        erros=[]; pg.on("pageerror", lambda e: erros.append(str(e)))
        await pg.goto(U, wait_until="load", timeout=120000)
        try: await pg.wait_for_function(E, timeout=300000)
        except Exception as e: print("WAIT_FAIL", str(e)[:100])
        await pg.wait_for_timeout(3000)
        d = await pg.evaluate(J)
        print("ERROS", erros[:2])
        print("ESPERA", json.dumps(d["espera"]))
        print("PIVOS", json.dumps(d["pivos"]))
        print("HUD", d["hud"][:100])
        await b.close()
asyncio.run(main())
