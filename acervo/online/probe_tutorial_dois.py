import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&carro=%s&auto=1"

async def roda(pg, carro):
    await pg.goto(BASE % carro, wait_until="load", timeout=120000)
    await pg.wait_for_function("() => window.__jogo && window.Tutorial", timeout=90000)
    # espera o carro montar (ate 40s)
    for _ in range(40):
        st = await pg.evaluate("() => { const e = window.__jogo.estado(); return {id: e.carroId, tut: window.Tutorial.estado(), passo: (document.getElementById('tutPasso')||{}).textContent, titulo: (document.getElementById('tutTitulo')||{}).textContent, cartao: [...document.querySelectorAll('div')].some(d => (d.textContent||'').includes('Como pilotar'))}; }")
        if st["id"] and st["tut"]["aberto"]:
            break
        await pg.wait_for_timeout(1000)
    st["carro_pedido"] = carro
    return st

async def main():
    erros = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width":1280,"height":720})
        pg.on("pageerror", lambda e: erros.append(str(e)))
        print("FERRARI:", json.dumps(await roda(pg, "ferrari"), ensure_ascii=False))
        print("BUSA:", json.dumps(await roda(pg, "busa"), ensure_ascii=False))
        print("erros:", json.dumps(erros[:4], ensure_ascii=False))
        await b.close()

asyncio.run(main())
