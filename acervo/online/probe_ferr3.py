import asyncio, json, base64
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=ferrari&pista=rota66&auto=1"

async def main():
    logs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 960, "height": 540})
        pg.on("console", lambda m: logs.append(m.text[:220]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        await pg.wait_for_timeout(20000)
        for l in logs:
            if any(k in l for k in ("MONTAGL", "RODAS", "peças", "cenario")):
                print("LOG", l)
        try:
            cdp = await pg.context.new_cdp_session(pg)
            r = await cdp.send("Page.captureScreenshot", {"format": "png"})
            open("/tmp/ferr_v4.png", "wb").write(base64.b64decode(r["data"]))
            print("SHOT cdp ok")
        except Exception as e:
            print("SHOT cdp fail", str(e)[:150])
        await b.close()

asyncio.run(main())
