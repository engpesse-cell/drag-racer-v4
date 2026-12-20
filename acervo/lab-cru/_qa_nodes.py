import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        erros=[]
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=nodes", wait_until="load")
        await pg.wait_for_timeout(4000)
        out = await pg.evaluate("""() => {
          const c = window.__lab && window.__lab.__cena;
          return null;
        }""")
        # varre a cena pelo THREE: pega o primeiro WebGLRenderer via canvas -> nao dá; subo um dump
        dump = await pg.evaluate("""async () => {
          const T = window.THREE;
          const loader = new T.GLTFLoader();
          if (T.DRACOLoader) { const d = new T.DRACOLoader(); d.setDecoderPath('/models/draco/'); loader.setDRACOLoader(d); }
          const g = await loader.loadAsync('/models/ferrari-opt.glb');
          const linhas = [];
          g.scene.traverse(o => {
            const b = new T.Box3().setFromObject(o);
            const s = new T.Vector3(); b.getSize(s);
            const c = new T.Vector3(); b.getCenter(c);
            linhas.push({n: o.name || '(sem nome)', tipo: o.type, pai: (o.parent && o.parent.name) || '',
              tam: [+s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2)],
              c:[+c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2)], mesh: !!o.isMesh});
          });
          return linhas;
        }""")
        inter = [d for d in dump if d["mesh"]]
        print("TOTAL NODES", len(dump), "MESHES", len(inter))
        for d in inter[:60]:
            print(json.dumps(d, ensure_ascii=False))
        print("ERROS", erros[:5])
        await b.close()

asyncio.run(main())
