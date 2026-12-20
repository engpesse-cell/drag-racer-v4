import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width":1440,"height":900})
        erros=[]; pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=restore", wait_until="load")
        await pg.wait_for_timeout(3500)
        await pg.click("#bt-reset")
        await pg.keyboard.down("Space"); await pg.wait_for_timeout(1500); await pg.keyboard.up("Space")
        await pg.wait_for_timeout(300)
        antes = await pg.evaluate("() => { const S=LabInercia.S; return {kmh:+(S.v*3.6).toFixed(1), w:+S.w.toFixed(1), marcha:S.marcha, slip:+S.slip.toFixed(2), temp:Math.round(S.temp)} }")
        r = await pg.evaluate("() => { window.__lab.medeTudo(); const S=LabInercia.S; return {kmh:+(S.v*3.6).toFixed(1), w:+S.w.toFixed(1), marcha:S.marcha, slip:+S.slip.toFixed(2), temp:Math.round(S.temp)} }")
        print("ANTES", json.dumps(antes), "\nDEPOIS", json.dumps(r))
        print("ERROS", erros[:4])
        await b.close()
asyncio.run(main())
