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
        await pg.wait_for_timeout(4000)
        dom = await pg.evaluate("""() => {
          const c = document.getElementById('tut');
          if (!c) return {tem:false};
          const r = c.getBoundingClientRect();
          return {tem:true, display:getComputedStyle(c).display, w:Math.round(r.width), h:Math.round(r.height),
                  x:Math.round(r.x), y:Math.round(r.y),
                  titulo:(document.getElementById('tutTitulo')||{}).textContent,
                  passo:(document.getElementById('tutPasso')||{}).textContent};
        }""")
        print("DOM:", json.dumps(dom, ensure_ascii=False))
        await pg.screenshot(path="qa/tut_passo1.png")
        await pg.keyboard.down("Space")
        await pg.wait_for_timeout(3500)
        await pg.keyboard.up("Space")
        await pg.wait_for_timeout(600)
        dom2 = await pg.evaluate("""() => ({
          titulo:(document.getElementById('tutTitulo')||{}).textContent,
          passo:(document.getElementById('tutPasso')||{}).textContent,
          tut: window.Tutorial.estado(),
          rpm: Math.round(window.__jogo.estado().carro.rpm)
        })""")
        print("DEPOIS:", json.dumps(dom2, ensure_ascii=False))
        await pg.screenshot(path="qa/tut_passo2.png")
        print("erros:", json.dumps(erros[:5], ensure_ascii=False))
        await b.close()

asyncio.run(main())
