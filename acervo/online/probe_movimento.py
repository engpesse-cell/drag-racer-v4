import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=ferrari&pista=rota66&auto=1"
OUT = "/root/bancada-online/qa"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=120000)
        await pg.wait_for_function("window.__rodasGabPivo && window.__rodasGabPivo.feitas", timeout=240000)
        await pg.keyboard.down("Space")
        # roda até o cronômetro passar de 3 s (prova em movimento, não parado na árvore)
        await pg.wait_for_function("document.body.innerText.includes(' 3.') || parseFloat(document.body.innerText) > 3", timeout=180000)
        d = await pg.evaluate("""() => {
            const p = window.__pivosObj || [];
            return {
              hud: document.body.innerText.replace(/\\s+/g,' ').slice(0,90),
              q: p.map(o => o.quaternion.toArray().map(v => +v.toFixed(3))),
              susp: window.__suspUlt, dir: window.__direcao,
              gab: window.__rodasGabarito, pivo: window.__rodasGabPivo
            };
        }""")
        await pg.screenshot(path=f"{OUT}/beta_ferrari_movimento.png", timeout=180000)
        print(json.dumps({"estado": d, "erros": erros}, ensure_ascii=False, indent=1))
        await b.close()

asyncio.run(main())
