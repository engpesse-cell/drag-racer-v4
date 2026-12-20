import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/som-teste.html"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page()
        ev = []
        pg.on("console", lambda m: ev.append("PAGE " + m.text[:160]))
        pg.on("pageerror", lambda e: ev.append("ERR " + str(e)[:160]))
        pg.on("requestfailed", lambda r: ev.append("FAIL " + r.url[:100]))
        await pg.goto(URL, wait_until="load", timeout=60000)
        await pg.wait_for_timeout(1200)
        await pg.click("#liga")
        await pg.keyboard.down("w")
        for s in (8, 20):
            await pg.wait_for_timeout(s * 1000 - (0 if s == 6 else 0))
            st = await pg.evaluate("(function(){try{var e=window.Som.estado();return {falha:e.falha,pela:e.pela,ctx:e.ctx,blocos:e.blocos,rms:e.rms,rpm:e.rpm}}catch(x){return 'ERRO'+x.message}})()")
            print(s, json.dumps(st, ensure_ascii=False)[:400])
        print("TEXTO:")
        print((await pg.inner_text("#out"))[:2000])
        print("EVENTOS:", [e for e in ev if e.startswith(("ERR", "FAIL"))][:8])
        await b.close()

asyncio.run(main())
