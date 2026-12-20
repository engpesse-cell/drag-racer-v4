import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        await pg.evaluate("() => Bake.sobe('ferrari')")
        for fr in (0, 1000, 20000, 200000, 2000000):
            d = await pg.evaluate("(o)=>Bake.pull(o)", {"thr":1.0,"inercia":2000,"seg":3.0,"freio":fr})
            rp=[a['rpm'] for a in d['amostras']]
            print("freio %8d -> rpm final %6.0f  (traço: %s)" % (fr, rp[-1], " ".join("%.0f"%x for x in rp[::3])), flush=True)
        await b.close()
asyncio.run(main())
