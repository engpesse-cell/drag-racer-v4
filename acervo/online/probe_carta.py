import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&carro=ferrari&auto=1"

async def main():
    erros = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width":1280,"height":720})
        pg.on("pageerror", lambda e: erros.append(str(e)))
        await pg.goto(URL, wait_until="load", timeout=120000)
        await pg.wait_for_function("() => window.__jogo && window.Tutorial", timeout=90000)
        await pg.wait_for_timeout(2500)
        antes = await pg.evaluate("() => { const e = window.__jogo.estado(); return {carroId: e.carroId, tut: window.Tutorial.estado(), passo:(document.getElementById('tutPasso')||{}).textContent}; }")
        # chama o MESMO gancho que jogo.js:1162 usa quando o carro e' a busa
        carta = await pg.evaluate("""() => {
          window.Tutorial.carta();
          const c = [...document.querySelectorAll('div')].find(d => (d.textContent||'').includes('Como pilotar'));
          const r = c ? c.getBoundingClientRect() : null;
          return {criado: !!c, w: r && Math.round(r.width), h: r && Math.round(r.height),
                  linhas: c ? (c.querySelectorAll('tr').length) : 0,
                  botao: c ? !!([...c.querySelectorAll('button')].find(x => x.textContent.includes('COME'))) : false};
        }""")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path="qa/tut_carta_moto.png", timeout=60000)
        print("ANTES:", json.dumps(antes, ensure_ascii=False))
        print("CARTAO:", json.dumps(carta, ensure_ascii=False))
        print("passos_definidos:", await pg.evaluate("() => window.Tutorial.passos.map(p => p.t)"))
        print("erros:", json.dumps(erros[:4], ensure_ascii=False))
        await b.close()

asyncio.run(main())
