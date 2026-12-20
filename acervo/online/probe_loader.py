import asyncio, json
from playwright.async_api import async_playwright
U = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=busa"
TEST = """() => {
  window.__man = 'iniciando';
  try {
    var l = new window.THREE.GLTFLoader();
    var d = new window.THREE.DRACOLoader(); d.setDecoderPath('/models/draco/'); l.setDRACOLoader(d);
    l.load('/models/hayabusa/scene.gltf', function () { window.__man = 'OK'; },
      undefined, function (e) { window.__man = 'ERRO ' + String(e && (e.message || e.type) || e); });
  } catch (e) { window.__man = 'THROW ' + e.message; }
  return window.__man;
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(U, wait_until="domcontentloaded")
        await pg.wait_for_timeout(20000)
        print("DISPARO", await pg.evaluate(TEST))
        await pg.wait_for_timeout(25000)
        print("RESULTADO", await pg.evaluate("() => window.__man"))
        await b.close()
asyncio.run(main())
