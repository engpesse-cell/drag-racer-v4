import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox", "--mute-audio"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        errs = []
        pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)[:200]))
        await pg.goto("http://127.0.0.1:8899/index.html")
        await pg.wait_for_function("window.__jogo !== undefined", timeout=90000)
        await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('#bt-entrar').click()")
        await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('.gar-card').click()")
        await pg.wait_for_timeout(2500)

        bandas = await pg.evaluate("""() => {
          const H = innerHeight, W = innerWidth;
          const r = e => { if (!e) return null; const b = e.getBoundingClientRect();
            return {y0: +b.top.toFixed(0), y1: +b.bottom.toFixed(0), x0: +b.left.toFixed(0), x1: +b.right.toFixed(0)}; };
          const topo = r(document.querySelector('.hud-topo'));
          const base = r(document.querySelector('.hud-base'));
          const cam = window.Cameras ? window.Cameras.passo(0, 0) : null;
          return {W, H, topo, base, cam: cam ? {pos: cam.pos, alvo: cam.alvo, fov: cam.fov, plano: cam.plano} : null};
        }""")
        print(json.dumps(bandas, ensure_ascii=False))
        try:
            await pg.screenshot(path="/tmp/foto_largada.png", timeout=8000)
        except Exception as e: print("SHOT1 falhou:", str(e)[:80])

        # durante a corrida (camera de jogo 'lado' com os dois carros em pista)
        await pg.evaluate("window.__jogo.gas(true)")
        for i in range(40):
            await pg.wait_for_timeout(200)
            st = await pg.evaluate("window.__jogo.estado()")
            if st["carro"] and st["carro"]["x"] > 55:
                break
        b2 = await pg.evaluate("() => { const c = window.Cameras.passo(0,0); return {pos:c.pos, alvo:c.alvo, fov:c.fov, plano:c.plano}; }")
        print(json.dumps(b2))
        try:
            await pg.screenshot(path="/tmp/foto_corrida.png", timeout=8000)
        except Exception as e: print("SHOT2 falhou:", str(e)[:80])
        print("ERROS:", errs[:4])
        await b.close()

asyncio.run(main())
