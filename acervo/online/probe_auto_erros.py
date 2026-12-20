import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&carro=ferrari&auto=1"

async def main():
    errs = []
    cons = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        pg.on("pageerror", lambda e: errs.append(e.stack or str(e)))
        pg.on("console", lambda m: cons.append((m.type, m.text[:200])))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
        await pg.wait_for_timeout(25000)
        print("erros:", len(errs))
        for e in errs[:3]:
            print("---", e[:600].replace("\n", " | "))
        print("tela:", await pg.evaluate("() => ({tela: window.__tela || (document.querySelector('.tela.ativa')||{}).id, estado: window.__jogo && __jogo.estado().estado, carro: window.__jogo && (__jogo.estado().carro||{}).id})"))
        print("logs:", [c for c in cons if 'cenario' in c[1] or 'QUAL' in c[1]][:6])
        await b.close()

asyncio.run(main())
