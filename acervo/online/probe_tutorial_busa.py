import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&carro=busa&auto=1"

async def main():
    erros = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width":1280,"height":720})
        pg.on("pageerror", lambda e: erros.append(str(e)))
        await pg.goto(URL, wait_until="load", timeout=120000)
        await pg.wait_for_function("() => window.__jogo && window.Tutorial", timeout=90000)
        await pg.wait_for_timeout(5000)
        info = await pg.evaluate("""() => {
          const e = window.__jogo.estado();
          const cartao = [...document.querySelectorAll('div')].find(d => d.textContent.includes('COMO PILOTAR') || d.textContent.includes('Como pilotar'));
          return {carro: e.carro && e.carro.id, carroId: e.carroId, tut: window.Tutorial.estado(),
                  cartao: !!cartao, temTut: !!document.getElementById('tut'),
                  titulo: (document.getElementById('tutTitulo')||{}).textContent,
                  passo: (document.getElementById('tutPasso')||{}).textContent};
        }""")
        print("BUSA:", json.dumps(info, ensure_ascii=False))
        await pg.screenshot(path="qa/tut_busa.png", timeout=60000)
        print("erros:", json.dumps(erros[:5], ensure_ascii=False))
        await b.close()

asyncio.run(main())
