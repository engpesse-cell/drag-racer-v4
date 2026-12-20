import asyncio, json
from playwright.async_api import async_playwright
U = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari"
JS = """() => {
  const C = window.Cameras; if (!C) return {erro:'sem Cameras'};
  const fora = { nomes: C.nomes(), jogador: C.jogador() };
  C.usa('perseguidor', true);
  fora.inicial = C.ajuste();
  fora.clampBaixo = C.ajusta({ dist: 0, alt: 0, fov: 1 });
  fora.clampAlto = C.ajusta({ dist: 99, alt: 99, fov: 999 });
  fora.giro = C.gira(Math.PI / 4);
  C.usa('orbita', true);
  fora.passo = C.passo(0.016, 1).fov;
  return fora;
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(U)
        try:
            await pg.wait_for_function("() => window.Cameras && window.__cena", timeout=120000)
        except Exception as e:
            print("TIMEOUT", e)
        await pg.wait_for_timeout(4000)
        print(json.dumps(await pg.evaluate(JS), ensure_ascii=False))
        await b.close()
asyncio.run(main())
