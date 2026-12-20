import asyncio, base64
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&carro=ferrari&auto=1"

CAPT = """() => {
  const rd = window.__renderer, sc = window.__cena, cam = window.__camera;
  if (!rd || !sc || !cam) return {erro: 'sem globais'};
  const e = window.__jogo.estado(); const c = e.carro || {};
  const x = c.x || 20, z = c.z || 0;
  cam.position.set(x - 26, 11, 30);
  cam.lookAt(x + 70, 1.5, 0);
  cam.updateMatrixWorld(true);
  rd.render(sc, cam);
  return {png: rd.domElement.toDataURL('image/png'), calls: rd.info.render.calls, tris: rd.info.render.triangles, x: x, z: z};
}"""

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
        info = await pg.evaluate(CAPT)
        if info.get("png"):
            open("/root/bancada-online/qa/final_paisagem.png", "wb").write(base64.b64decode(info["png"].split(",", 1)[1]))
            print("ok", info["calls"], info["tris"], info["x"], info["z"])
        else:
            print("falhou", info)
        print("qual:", await pg.evaluate("() => window.__qualidade"))
        await b.close()

asyncio.run(main())
