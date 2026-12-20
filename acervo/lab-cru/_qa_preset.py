import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width":1440,"height":900})
        erros=[]
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        pg.on("console", lambda m: erros.append("CONSOLE "+m.text[:140]) if m.type=="error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=preset", wait_until="load")
        await pg.wait_for_timeout(3500)
        for v in ["rua","esportivo","pista"]:
            await pg.select_option("#preset", v)
            await pg.wait_for_timeout(200)
            mu = await pg.evaluate("() => LabInercia.P.mu")
            await pg.click("#bt-medir")
            await pg.wait_for_timeout(3500)
            r = await pg.evaluate("() => window.__lab.resultados()")
            print(v, "mu", mu, "→ 0-100", (r['0-100 km/h'] or {}).get('t'), "· 0-200", (r['0-200 km/h'] or {}).get('t'), "· 400m", (r['400 m'] or {}).get('t'))
        await pg.select_option("#preset","esportivo")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path="/root/lab-cru/_print_lab_presets.png")
        print("ERROS", erros[:5])
        await b.close()
asyncio.run(main())
