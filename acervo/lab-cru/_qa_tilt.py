import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width":1440,"height":900})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=tilt", wait_until="load")
        await pg.wait_for_timeout(3500)
        await pg.evaluate("() => { document.getElementById('rampaPct').value = 8; document.getElementById('rampaPct').dispatchEvent(new Event('input')); }")
        await pg.wait_for_timeout(800)
        r = await pg.evaluate("""() => ({rampa: LabInercia.P.rampaPct,
            temMundo: typeof mundo !== 'undefined' && !!mundo,
            rot: (window.__mk ? 0 : null)})""")
        print("estado", json.dumps(r, ensure_ascii=False))
        print("ERROS", errs[:5])
        await pg.screenshot(path="/root/lab-cru/_print_tilt.png")
        await b.close()
asyncio.run(main())
