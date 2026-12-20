import asyncio, base64
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&carro=ferrari&auto=1"

CAPT = """(exp) => {
  const rd = window.__renderer, sc = window.__cena, cam = window.__camera;
  if (!rd || !sc || !cam) return {erro: 'sem globais'};
  if (exp) rd.toneMappingExposure = exp;
  const e = window.__jogo.estado(); const c = e.carro || {};
  const x = c.x || 20, z = c.z || 0;
  cam.position.set(x - 26, 11, 30);
  cam.lookAt(x + 70, 1.5, 0);
  cam.updateMatrixWorld(true);
  rd.render(sc, cam);
  return {png: rd.domElement.toDataURL('image/png'), exp: rd.toneMappingExposure};
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
        await pg.wait_for_timeout(22000)
        for i in range(15):
            if (await pg.evaluate("() => window.Cenario ? Cenario.pecas().transito : 0")) >= 4:
                break
            await pg.wait_for_timeout(2000)
        for exp in [0.92, 0.7, 0.55, 0.42]:
            info = await pg.evaluate(CAPT, exp)
            path = f"/root/bancada-online/qa/exp_{int(exp*100)}.png"
            if info.get("png"):
                open(path, "wb").write(base64.b64decode(info["png"].split(",", 1)[1]))
                print("exp", info["exp"], "->", path)
        print("luzes:", await pg.evaluate("""() => {
          const out=[]; window.__cena.traverse(o=>{ if(o.isLight) out.push([o.type, +o.intensity.toFixed(2), '#'+o.color.getHexString()]); });
          return out;
        }"""))
        await b.close()

asyncio.run(main())
