import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        await pg.evaluate("() => Bake.sobe('ferrari')")
        for J in (2000, 8000, 30000):
            d = await pg.evaluate("(o)=>Bake.puxada(o)", {"thr":1.0,"seg":20,"inercia":J,"freio":0,"sobe":0,"zera":True,"din":4500})
            rp = d['rpms'][::20]
            print("J=%-6s WOT: %s" % (J, " ".join("%.0f"%x for x in rp)), flush=True)
        await b.close()
asyncio.run(main())
