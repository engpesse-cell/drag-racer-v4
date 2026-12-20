import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=ferrari&pista=rota66&auto=1"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 640, "height": 360})
        await pg.goto(URL, wait_until="domcontentloaded", timeout=120000)
        await pg.wait_for_function("window.__rodasGabPivo && window.__rodasGabPivo.feitas", timeout=240000)
        await pg.keyboard.down("Space")
        for k in range(6):
            await pg.wait_for_timeout(1500)
            d = await pg.evaluate("""() => {
                const j = window.__jogo || {};
                const s = (j.fis && j.fis.s) || {};
                const p = window.__pivosObj || [];
                return {
                  estado: j.estado, t: j.relogio ? +j.relogio.toFixed(2) : null,
                  v: s.v === undefined ? null : +s.v.toFixed(2),
                  rpm: s.rpm === undefined ? null : Math.round(s.rpm),
                  marcha: s.marcha, wRoda: s.wRoda === undefined ? null : +s.wRoda.toFixed(2),
                  gas: j.teclasGas, emb: s.emb === undefined ? null : +s.emb.toFixed(2),
                  q: p.map(o => o.quaternion.toArray().map(v => +v.toFixed(3))),
                  nomes: p.map(o => o.name),
                  hud: document.body.innerText.replace(/\\s+/g,' ').slice(0,120)
                };
            }""")
            print(k, json.dumps(d, ensure_ascii=False))
        await b.close()

asyncio.run(main())
