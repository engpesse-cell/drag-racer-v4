import asyncio, json
from playwright.async_api import async_playwright

Q = "carro=/models/impreza/scene.gltf&rival=/models/impreza/scene.gltf&comp=4.4"
LAB = f"http://127.0.0.1:8901/_teste/lab-camera.html?{Q}"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(LAB, wait_until="domcontentloaded", timeout=90000)
        await pg.wait_for_function("window.__pronto===true", timeout=240000)
        r = await pg.evaluate("""() => {
          var out = {};
          var bj = new THREE.Box3().setFromObject(carroJog.grupo);
          var sz = bj.getSize(new THREE.Vector3());
          out.caixa = {min: bj.min.toArray().map(v=>+v.toFixed(3)), max: bj.max.toArray().map(v=>+v.toFixed(3)),
                       tamanho: [ +sz.x.toFixed(3), +sz.y.toFixed(3), +sz.z.toFixed(3) ]};
          out.comp = +carroJog.comp.toFixed(2);
          out.malhas = window.__malhas().length;
          var lado = window.__plano('lado', 0);
          out.lado = lado;
          return out;
        }""")
        print(json.dumps(r, indent=1))
        await pg.screenshot(path="/root/arrancada/_teste/shots/lado_22b.png", timeout=180000)
        await b.close()

asyncio.run(main())
