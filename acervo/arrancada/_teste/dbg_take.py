import asyncio, json
from playwright.async_api import async_playwright

LAB = "http://127.0.0.1:8901/_teste/lab-camera.html"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        pg = await b.new_page(viewport={"width": 640, "height": 360})
        await pg.goto(LAB, wait_until="domcontentloaded", timeout=90000)
        await pg.wait_for_function("window.__pronto===true", timeout=180000)
        r = await pg.evaluate("""() => {
          var out = {};
          out.nomes = Cameras.nomes();
          out.ladoBaixoTake = !!(Cameras.PLANOS.ladoBaixo && Cameras.PLANOS.ladoBaixo.take);
          out.atual0 = Cameras.atual;
          Cameras.usa('lado', true);
          Cameras.usa('ladoBaixo', false);
          out.atual1 = Cameras.atual;
          var q = Cameras.passo(1/60, 0.016);
          out.passo1 = q.plano;
          var marcos = [];
          for (var i = 0; i < 120; i++) { var qq = Cameras.passo(1/60, 0.016*(i+2)); if (!marcos.length || marcos[marcos.length-1].p !== qq.plano) marcos.push({i:i, t:+(0.016*(i+2)).toFixed(2), p:qq.plano}); }
          out.marcos = marcos;
          return out;
        }""")
        print(json.dumps(r, indent=1))
        await b.close()

asyncio.run(main())
