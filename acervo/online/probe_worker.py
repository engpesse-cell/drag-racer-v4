import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?c=corvette"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page()
        ev = []
        pg.on("console", lambda m: ev.append("PAGE " + m.text[:200]))
        pg.on("pageerror", lambda e: ev.append("PAGEERR " + str(e)[:200]))
        pg.on("requestfailed", lambda r: ev.append("FAIL " + r.url[:120] + " " + str(r.failure)[:80]))
        pg.on("response", lambda r: ev.append("HTTP%d %s" % (r.status, r.url[:110])) if r.status >= 400 else None)

        def on_worker(w):
            ev.append("WORKER " + w.url[:110])
            w.on("console", lambda m: ev.append("WLOG " + m.text[:220]))
        pg.on("worker", on_worker)
        await pg.goto(URL, wait_until="load", timeout=60000)
        await pg.wait_for_timeout(6000)
        await pg.click("#motoBtn")
        await pg.wait_for_timeout(1000)
        await pg.keyboard.down("w")
        await pg.wait_for_timeout(14000)
        await pg.keyboard.up("w")
        st = await pg.evaluate("(function(){try{var e=window.Som.estado();return {falha:e.falha,ctx:e.ctx,blocos:e.blocos,rms:e.rms}}catch(x){return 'ERRO'+x.message}})()")
        for e in ev:
            if e.startswith(("FAIL", "HTTP", "WORKER", "WLOG", "PAGEERR")):
                print(e)
        print("ESTADO", json.dumps(st, ensure_ascii=False))
        await b.close()

asyncio.run(main())
