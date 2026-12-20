import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width":1280,"height":720})
        await pg.goto("https://bancada.listerfy.com.br/antigo.html?probe=som2", wait_until="load", timeout=90000)
        await pg.wait_for_function("() => window.Jogo && window.Jogo.carrega", timeout=60000)
        await pg.evaluate("() => window.Jogo.carrega()")
        await pg.wait_for_function("() => !!window.__jogo", timeout=90000)
        await pg.mouse.click(640, 300)
        await pg.evaluate("() => { __jogo.credito(999999); __jogo.compra('busa'); __jogo.escolhe('busa'); }")
        await asyncio.sleep(1)
        await pg.evaluate("() => { try { Som.ligaAudio(); } catch(e) { console.log('liga err '+e.message); } }")
        await pg.evaluate("() => __jogo.gas(1)")
        for i in range(6):
            await asyncio.sleep(2)
            s = await pg.evaluate("() => { var e = __jogo.estado(); return { rpm:(e.carro||{}).rpm, som:e.som }; }")
            som = s.get('som') or {}
            print(i, 'rpm', s.get('rpm'), 'pronto', som.get('pronto'), 'rodando', som.get('rodando'), 'ctx', som.get('ctx'), 'blocos', som.get('blocos'), 'nivel', som.get('nivel'), 'pela', som.get('pela'))
        await b.close()
asyncio.run(main())
