import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?probe=glb1"

async def main():
    log = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        pg.on("console", lambda m: log.append(m.text[:220]))
        pg.on("pageerror", lambda e: log.append("ERRO " + str(e)[:220]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        await asyncio.sleep(4)
        await pg.evaluate("() => window.Jogo.carrega()")
        for _ in range(60):
            if await pg.evaluate("() => !!window.__jogo"):
                break
            await asyncio.sleep(1)
        await pg.evaluate("""() => {
            try { HUB.fecha(); } catch(e) {}
            document.querySelectorAll('.hb-tela.on').forEach(e => e.classList.remove('on'));
            var h = document.getElementById('hub'); if (h) h.classList.remove('on');
            window.__jogo.credito(999999);
            window.__jogo.escolhe('busa');
        }""")
        await asyncio.sleep(12)
        info = await pg.evaluate("""() => {
            var st = window.__jogo.estado() || {};
            var carro = st.carro || {};
            return {
              estado: st.estado, carro3d: carro.carro3d, modelo: carro.modelo,
              rodas: window.__rodas || null,
              modulares: window.__rodasModulares || null,
              tris: window.__tris || null,
              filhos: (function(){ var n=0; try { window.__scene.traverse(()=>n++); } catch(e){} return n; })()
            };
        }""")
        print("INFO", json.dumps(info, ensure_ascii=False)[:1000])
        await pg.screenshot(path="/tmp/glb_garagem.png")
        # vai para a pista
        await pg.evaluate("() => window.__jogo.corre()")
        await asyncio.sleep(9)
        await pg.screenshot(path="/tmp/glb_pista.png")
        st = await pg.evaluate("() => window.__jogo.estado()")
        print("ESTADO", json.dumps({k: st.get(k) for k in ('estado','arvore','foul')}, ensure_ascii=False)[:300])
        print("--- LOG ---")
        for l in log:
            if any(k in l for k in ('MONTAGL','RODAS','3D','ERRO','erro','gltf','GLTF','texture','404','Falh')):
                print(l)
        await b.close()

asyncio.run(main())
