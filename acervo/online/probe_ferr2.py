import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=ferrari&pista=rota66&auto=1"

async def main():
    logs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 960, "height": 540})
        pg.on("console", lambda m: logs.append(m.text[:220]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        await pg.wait_for_timeout(22000)
        js = """(() => {
          const c = window.__jogo && window.__jogo.cena ? window.__jogo.cena() : null;
          if (!c) return {erro: 'sem cena'};
          let nos = 0, meshes = 0, tris = 0, nomes = [];
          let raiz = null;
          c.traverse(o => {
            if (o.isMesh) { meshes++; const g = o.geometry;
              tris += (g.index ? g.index.count : g.attributes.position.count)/3; }
            if (o.isGroup && !raiz && o.name) raiz = o;
          });
          const st = window.__jogo.estado();
          return {meshes, tris: Math.round(tris), estado: st.estado,
                  carro: st.carro ? {id: st.carro.id, v: st.carro.v, rpm: st.carro.rpm} : null};
        })()"""
        try:
            info = await pg.evaluate(js)
        except Exception as e:
            info = {"erro": str(e)[:200]}
        print("INFO", json.dumps(info, ensure_ascii=False))
        for l in logs:
            if "MONTAGL" in l or "RODAS" in l or "erro" in l.lower():
                print("LOG", l)
        try:
            await pg.screenshot(path="/tmp/ferr_v3.png", timeout=45000)
            print("SHOT ok")
        except Exception as e:
            print("SHOT fail", str(e)[:120])
        await b.close()

asyncio.run(main())
