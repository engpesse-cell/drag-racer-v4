import asyncio, base64, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&carro=ferrari"

CAPTURA = """() => {
  const rd = window.__renderer, sc = window.__cena, cam = window.__camera;
  if (!rd || !sc || !cam) return {erro: 'sem globais'};
  rd.render(sc, cam);
  return {png: rd.domElement.toDataURL('image/png'),
          calls: rd.info.render.calls, tris: rd.info.render.triangles};
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:160]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
        await asyncio.sleep(5)
        try:
            await pg.evaluate("() => window.Jogo && window.Jogo.carrega && window.Jogo.carrega()")
        except Exception:
            pass
        for i in range(60):
            if await pg.evaluate("() => !!(window.__renderer && window.Cenario && window.__cena)"):
                break
            await asyncio.sleep(1)
        for i in range(30):
            d = await pg.evaluate("() => window.Cenario.pecas()")
            if d.get("transito", 0) > 0 and d.get("hdr"):
                break
            await asyncio.sleep(2)
        await asyncio.sleep(3)
        info = await pg.evaluate(CAPTURA)
        if info.get("png"):
            open("/root/bancada-online/qa/definitivo_cenario.png", "wb").write(
                base64.b64decode(info["png"].split(",", 1)[1]))
            print("print ok · draw calls", info["calls"], "· tris", info["tris"])
        else:
            print("falhou:", info)
        print("pecas:", json.dumps(await pg.evaluate("() => window.Cenario.pecas()"), ensure_ascii=False))
        print("erros:", erros[:4])
        await b.close()

asyncio.run(main())
