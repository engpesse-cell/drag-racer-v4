import asyncio, json, sys
from playwright.async_api import async_playwright

CAR = sys.argv[1] if len(sys.argv) > 1 else "busa"
U = f"https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro={CAR}"

ESPERA = """() => {
  const mr = window.__malhasRoda || {};
  return Object.keys(mr).length >= 1;
}"""

JS = """() => ({
  malhasRoda: window.__malhasRoda || null,
  pivosPorCarro: window.__pivosPorCarro || null,
  rodasPorCarro: window.__rodasPorCarro || null,
  gabarito: window.__rodasGabarito || null,
  pivoErro: window.__pivoErro || null,
  hud: (document.querySelector('#hud') || {}).textContent
})"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1100, "height": 700})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)))
        await pg.goto(U, wait_until="load", timeout=120000)
        try:
            await pg.wait_for_function(ESPERA, timeout=240000)
        except Exception as e:
            print("WAIT_FAIL", str(e)[:140])
        await pg.wait_for_timeout(15000)
        r = await pg.evaluate(JS)
        print("ERROS", erros[:3])
        print(json.dumps(r, ensure_ascii=False, indent=1)[:2600])
        await pg.screenshot(path=f"/root/bancada-online/qa/{CAR}_pivos.png", timeout=180000)
        print("print ok")
        await b.close()

asyncio.run(main())
