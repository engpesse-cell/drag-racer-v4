import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width":1440,"height":900})
        erros=[]
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        pg.on("console", lambda m: erros.append("CONSOLE "+m.text[:150]) if m.type=="error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=otica", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.click("#bt-som"); await pg.wait_for_timeout(8000)
        await pg.keyboard.down("Space"); await pg.wait_for_timeout(4000)
        st = await pg.evaluate("""() => ({kmh:+(LabInercia.S.v*3.6).toFixed(0), marcha:LabInercia.S.marcha,
            blocosFrente:(window.__blocosFrente||null), som:MotorLab.estado().modo,
            blocos:MotorLab.estado().blocos, modoaudio:MotorLab.modoAudio})""")
        await pg.screenshot(path="/root/lab-cru/_print_otica.png")
        await pg.keyboard.up("Space")
        print(json.dumps(st, ensure_ascii=False))
        print("ERROS", erros[:6])
        await b.close()
asyncio.run(main())
