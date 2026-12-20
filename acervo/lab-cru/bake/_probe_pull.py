import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        await pg.evaluate("() => Bake.sobe('ferrari')")
        for inercia, thr, freio in ((5,1.0,0),(40,1.0,0),(200,1.0,0),(40,0.3,0),(40,1.0,60)):
            d = await pg.evaluate("(o)=>Bake.pull(o)", {"thr":thr,"inercia":inercia,"seg":8,"freio":freio})
            am = d['amostras']
            print("J=%-4s thr %.2f freio %3d -> rpm: %s" % (inercia, thr, freio, " ".join(str(a['rpm']) for a in am[::4])))
            print("      afr: %s | ar: %s" % (" ".join("%.1f"%a['afr'] for a in am[::4]), " ".join("%.0f"%a['ar'] for a in am[::4])))
        await b.close()
asyncio.run(main())
