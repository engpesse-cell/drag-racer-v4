import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        await pg.evaluate("() => Bake.sobe('ferrari')")
        for thr in (0.04, 0.30, 0.70, 1.00):
            d = await pg.evaluate("(o)=>Bake.mapa(o)", {"thr":thr,"freios":[0,40,80,120,160,220,300,400,520,700,900]})
            print("thr %.2f: %s" % (thr, " | ".join("%d Nm->%.0f rpm (afr %.1f)"%(q['freio'],q['rpm'],q['afr']) for q in d['pontos'])), flush=True)
        await b.close()
asyncio.run(main())
