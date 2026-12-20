import asyncio, json
from playwright.async_api import async_playwright
U = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=busa"
TEST = """(tipo) => {
  window.__man = 'iniciando ' + tipo;
  var l = new window.THREE.GLTFLoader();
  var d = new window.THREE.DRACOLoader();
  d.setDecoderPath('/models/draco/');
  try { d.setDecoderConfig({ type: tipo }); } catch (e) { window.__man = 'cfgerr ' + e.message; return window.__man; }
  l.setDRACOLoader(d);
  l.load('/models/ferrari-sem-rodas-leve.glb', function (g) { window.__man = 'OK ' + g.scene.children.length; },
    undefined, function (e) { window.__man = 'ERRO ' + String(e && (e.message || e.type) || e); });
  return window.__man;
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(U, wait_until="domcontentloaded")
        await pg.wait_for_timeout(15000)
        print("DISPARO", await pg.evaluate(TEST, "js"))
        await pg.wait_for_timeout(30000)
        print("RESULTADO", await pg.evaluate("() => window.__man"))
        await b.close()
asyncio.run(main())
