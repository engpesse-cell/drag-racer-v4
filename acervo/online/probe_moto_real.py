import asyncio, sys
from playwright.async_api import async_playwright

async def main():
    out = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        cons = []
        pg.on("console", lambda m: cons.append(m.text[:160]))
        await pg.goto("https://bancada.listerfy.com.br/antigo.html?c=corvette", wait_until="load")
        await pg.wait_for_timeout(2500)
        await pg.click("#motoBtn")
        await pg.wait_for_timeout(2500)
        # tutorial visivel?
        out["tut"] = await pg.evaluate("document.body.innerText.includes('Como pilotar')")
        await pg.screenshot(path="/tmp/m_tut.png")
        # fecha tutorial pelo botao COMEÇAR
        try:
            await pg.click("text=COME")
        except Exception as e:
            out["click_tut"] = str(e)[:80]
        await pg.wait_for_timeout(800)
        # embreagem + gas + camera
        await pg.keyboard.down("Shift")
        await pg.keyboard.down("w")
        await pg.wait_for_timeout(2500)
        out["fis"] = await pg.evaluate("({mf: !!window.MOTO_FIS, emb: MOTO4.estado().emb, puxada: MOTO4.estado().puxada, modo: MOTO4.estado().modoEmb, marcha: MOTO4.estado().marcha, rpm: MOTO4.estado().rpm, kmh: MOTO4.estado().kmh})")
        await pg.screenshot(path="/tmp/m_cam1.png")
        await pg.keyboard.up("Shift")
        await pg.wait_for_timeout(1200)
        out["meio"] = await pg.evaluate("({emb: MOTO4.estado().emb, puxada: MOTO4.estado().puxada, rpm: MOTO4.estado().rpm, kmh: MOTO4.estado().kmh})")
        await pg.wait_for_timeout(1500)
        out["pos_emb"] = await pg.evaluate("({emb: MOTO4.estado().emb, puxada: MOTO4.estado().puxada, rpm: MOTO4.estado().rpm, kmh: MOTO4.estado().kmh, marcha: MOTO4.estado().marcha})")
        await pg.screenshot(path="/tmp/m_cam2.png")
        for key, path in (("3", "/tmp/m_cam3.png"), ("4", "/tmp/m_cam4.png"), ("1", "/tmp/m_camPOV.png")):
            await pg.keyboard.press(key)
            await pg.wait_for_timeout(1200)
            await pg.screenshot(path=path)
        out["erros"] = errs[:4]
        out["som"] = [c for c in cons if "som" in c.lower() or "motor" in c.lower()][:4]
        out["estado"] = await pg.evaluate("({fps: MOTO4.estado().fps, som: MOTO4.estado().som, dbg: {calls: MOTO4.estado().dbg.calls}})")
        await b.close()
    for k, v in out.items():
        print(k, "=", v)

asyncio.run(main())
