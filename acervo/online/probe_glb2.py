import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?probe=glb2"

async def main():
    log = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        pg.on("console", lambda m: log.append(m.text[:300]))
        pg.on("pageerror", lambda e: log.append("ERRO " + str(e)[:300]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        await asyncio.sleep(4)
        await pg.evaluate("() => window.Jogo.carrega()")
        for _ in range(60):
            if await pg.evaluate("() => !!window.__jogo"):
                break
            await asyncio.sleep(1)
        print("CHAVES", json.dumps(await pg.evaluate("() => Object.keys(window.__jogo)")))
        print("GLOBAIS", json.dumps(await pg.evaluate("() => Object.keys(window).filter(k=>/carro|scene|modelo|busa|pista/i.test(k)).slice(0,40)")))
        await pg.evaluate("""() => {
            try { HUB.fecha(); } catch(e) {}
            document.querySelectorAll('.hb-tela.on').forEach(e => e.classList.remove('on'));
            var h = document.getElementById('hub'); if (h) h.classList.remove('on');
            window.__jogo.credito(999999);
        }""")
        await pg.evaluate("() => window.__jogo.escolhe('busa')")
        await asyncio.sleep(14)
        print("ESTADO", json.dumps(await pg.evaluate("() => window.__jogo.estado()"), ensure_ascii=False)[:1500])
        print("FICHA", json.dumps(await pg.evaluate("""() => {
            var r = {};
            try { r.carro3d = window.__jogo.estado().carro && window.__jogo.estado().carro.carro3d; } catch(e){}
            return r;
        }"""))[:300])
        try:
            await pg.screenshot(path="/tmp/glb_pista.png", timeout=15000, animations="disabled")
            print("FOTO ok")
        except Exception as e:
            print("FOTO falhou", str(e)[:120])
        print("--- LOG COMPLETO ---")
        for l in log[-60:]:
            print(l)
        await b.close()

asyncio.run(main())
