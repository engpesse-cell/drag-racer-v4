import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&carro=ferrari&auto=1"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width":1280,"height":720})
        await pg.goto(URL, wait_until="load", timeout=120000)
        await pg.wait_for_function("() => window.__jogo && window.__jogo.estado", timeout=90000)
        await pg.wait_for_timeout(3000)
        dom = await pg.evaluate("""() => {
          const c = document.getElementById('tut');
          const t = document.getElementById('tutTitulo');
          const j = document.getElementById('__jogo');
          const cs = c ? getComputedStyle(c) : null;
          return {
            tem_tut: !!c,
            html_pai: c ? (c.parentElement && c.parentElement.id) : null,
            display: cs ? cs.display : null,
            z: cs ? cs.zIndex : null,
            rect: c ? c.getBoundingClientRect().toJSON() : null,
            titulo_txt: t ? t.textContent.slice(0,40) : null,
            jogo_pos: j ? getComputedStyle(j).position : null,
            jogo_rect: j ? j.getBoundingClientRect().toJSON() : null
          };
        }""")
        print("DOM:", json.dumps(dom, ensure_ascii=False))

        # sequencia de tentativas até o carro andar
        seq = []
        for step in range(12):
            await pg.keyboard.down("Space")
            await pg.wait_for_timeout(700)
            e = await pg.evaluate("() => { const s = window.__jogo.estado(); return {est:s.estado, v:+(s.carro.v||0).toFixed(2), rpm:Math.round(s.carro.rpm||0), m:s.carro.marcha, foul:s.foul, tut:window.Tutorial?window.Tutorial.estado():null}; }")
            seq.append(e)
            if e["v"] > 1:
                break
        await pg.keyboard.up("Space")
        print("SEQ:", json.dumps(seq, ensure_ascii=False))
        print("erros:", [])
        await b.close()

asyncio.run(main())
