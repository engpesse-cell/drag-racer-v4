import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width":1400,"height":820})
        pg.on("pageerror", lambda e: print("ERR", str(e)[:120]))
        await pg.goto("https://bancada.listerfy.com.br/antigo.html?probe=b7", wait_until="load")
        await pg.wait_for_function("()=>!!window.Jogo", timeout=30000)
        await pg.evaluate("()=>Jogo.carrega()")
        await pg.wait_for_function("()=>!!window.__jogo", timeout=90000)
        await pg.mouse.click(700, 400)
        r = await pg.evaluate("""()=>{const j=window.__jogo;
          j.credito(999999); try{j.compra('busa')}catch(e){}
          const est=j.escolhe('busa'); return est;}""")
        print("ESC", json.dumps(r, ensure_ascii=False)[:300])
        await asyncio.sleep(9)
        s = await pg.evaluate("()=>window.__jogo.estado()")
        print("A", json.dumps({k:s.get(k) for k in ('kmh','fase','som')}, ensure_ascii=False)[:400])
        await pg.screenshot(path="/tmp/busa_garagem.png")
        await b.close()
asyncio.run(main())
