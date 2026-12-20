import asyncio, json
from playwright.async_api import async_playwright
U = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=busa"
JS = """() => ({ log: window.__montaLog || [], erros: window.__loadErros || [], gate: window.__gate || null,
  piv: Object.keys(window.__pivosPorCarro || {}), rod: Object.keys(window.__rodasPorCarro || {}) })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        msgs = []
        pg.on("console", lambda m: msgs.append(m.text[:160]))
        pg.on("pageerror", lambda e: msgs.append("PAGEERROR " + str(e)[:160]))
        await pg.goto(U, wait_until="domcontentloaded")
        await pg.wait_for_timeout(55000)
        r = await pg.evaluate(JS)
        print("PIV", r["piv"], "ROD", r["rod"])
        print("GATE", json.dumps(r["gate"]))
        print("LOGS", " | ".join([m for m in msgs if "MONTAGL" in m or "RODAS" in m or "ERROR" in m])[:900])
        await b.close()
asyncio.run(main())
