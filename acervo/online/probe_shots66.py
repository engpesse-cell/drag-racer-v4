import asyncio, base64
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&carro=ferrari&auto=1"

CAPT = """() => {
  const rd = window.__renderer, sc = window.__cena, cam = window.__camera;
  if (!rd || !sc || !cam) return {erro: 'sem globais'};
  rd.render(sc, cam);
  return {png: rd.domElement.toDataURL('image/png'), calls: rd.info.render.calls, tris: rd.info.render.triangles};
}"""

async def shoot(pg, path):
    info = await pg.evaluate(CAPT)
    if info.get("png"):
        open(path, "wb").write(base64.b64decode(info["png"].split(",", 1)[1]))
        return {k: info[k] for k in ("calls", "tris")}
    return info

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
        await pg.wait_for_timeout(22000)
        for i in range(20):
            if (await pg.evaluate("() => window.Cenario ? Cenario.pecas().transito : 0")) >= 4:
                break
            await pg.wait_for_timeout(2000)
        print("a:", await shoot(pg, "/root/bancada-online/qa/final_na_linha.png"))
        print("estado:", await pg.evaluate("() => {const e=__jogo.estado(); return {estado:e.estado, cam:e.camera, tempo:e.tempo, dist:e.dist};}"))
        await pg.keyboard.down(" ")
        await pg.wait_for_timeout(12000)
        print("b:", await shoot(pg, "/root/bancada-online/qa/final_rolando.png"))
        print("estado2:", await pg.evaluate("() => {const e=__jogo.estado(); return {estado:e.estado, cam:e.camera, tempo:e.tempo, v:(e.carro||{}).v, rpm:(e.carro||{}).rpm, marcha:(e.carro||{}).marcha, qual:window.__qualidade};}"))
        await pg.keyboard.up(" ")
        await b.close()

asyncio.run(main())
