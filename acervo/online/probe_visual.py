import asyncio, sys
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?c=corvette"
SAIDA = sys.argv[1] if len(sys.argv) > 1 else "/tmp/moto_visual.png"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        console = []
        pg.on("console", lambda m: console.append((m.type, m.text)))
        pg.on("pageerror", lambda e: console.append(("pageerror", str(e))))
        await pg.goto(URL, wait_until="load")
        await pg.wait_for_timeout(3500)
        await pg.click("#motoBtn")
        await pg.wait_for_timeout(2500)
        await pg.keyboard.down("w")
        await pg.wait_for_timeout(7000)
        await pg.keyboard.up("w")
        e = await pg.evaluate("window.MOTO4.estado()")
        d = e.get("dbg", {})
        print("kmh", round(e["kmh"],1), "fps", round(e.get("fps",0),1), "erros", len([c for c in console if c[0] in ("error","pageerror")]))
        print("dbg hdr", d.get("hdr"), "sombraProj", d.get("sombraProj"), "sombraRecv", d.get("sombraRecv"))
        await pg.screenshot(path=SAIDA)
        for t, m in console[-14:]:
            print("[console]", t, str(m)[:180])
        await b.close()

asyncio.run(main())
