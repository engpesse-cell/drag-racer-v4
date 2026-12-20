import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":720})
        pg.on("console", lambda m: print("CONS:", m.text[:120]) if "som" in m.text.lower() or "erro" in m.text.lower() else None)
        await pg.goto("https://bancada.listerfy.com.br/antigo.html?probe=som1", wait_until="load", timeout=90000)
        await pg.wait_for_function("() => window.Jogo && window.Jogo.carrega", timeout=60000)
        await pg.evaluate("() => window.Jogo.carrega()")
        await pg.wait_for_function("() => !!window.__jogo", timeout=90000)
        await pg.mouse.click(640, 400)
        await pg.evaluate("() => { window.__jogo.credito(999999); window.__jogo.compra('busa'); window.__jogo.escolhe('busa'); }")
        await pg.evaluate("() => { try{ Som.ligaAudio && Som.ligaAudio(); }catch(e){} }")
        await asyncio.sleep(2)
        await pg.evaluate("() => window.__jogo.gas(1)")
        for i in range(8):
            await pg.evaluate("() => { try{ Som.ligaAudio && Som.ligaAudio(); }catch(e){} }")
        await asyncio.sleep(2)
        s=await pg.evaluate("() => { var e=window.__jogo.estado(); return {rpm:(e.carro||{}).rpm, som:e.som}; }")
            print(i, json.dumps(s, ensure_ascii=False)[:220])
        print("RMS", await pg.evaluate("() => (window.Som && Som.rms) ? Som.rms?Som.rms():Som.nivel?Som.nivel():0 : 'sem rms'"))
        await b.close()
asyncio.run(main())
