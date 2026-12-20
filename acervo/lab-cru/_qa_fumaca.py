import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width":1440,"height":900})
        erros=[]
        pg.on("pageerror", lambda e: erros.append(str(e)[:300]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=fum", wait_until="load")
        await pg.wait_for_timeout(3500)
        await pg.click("#bt-burnout")
        await pg.wait_for_timeout(3000)
        print(json.dumps(await pg.evaluate("""() => ({vivos:(window.__lab&&window.__lab.fumaca)||0,
            slip:+LabInercia.S.slip.toFixed(2), rpm:Math.round(LabInercia.S.wMot*60/(2*Math.PI))})"""), ensure_ascii=False))
        print("ERROS", erros[:4])
        await pg.screenshot(path="/root/lab-cru/_qa_fumaca.png")
        await b.close()
asyncio.run(main())
