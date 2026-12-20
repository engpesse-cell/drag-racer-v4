import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        await pg.evaluate("() => Bake.sobe('ferrari')")
        for rpm in (1200, 4000):
            for thr in (0.0, 0.04, 0.1, 0.25, 0.5, 0.75, 1.0):
                d = await pg.evaluate("(o)=>Bake.ensaio(o)", {"rpm":rpm,"thr":thr,"din":4500,"seg":1.0})
                print("rpm %5d thr %.2f -> lido %.2f | torque %7.1f Nm | MAP %6.1f kPa | ar %5.1f scfm | afr %5.2f | rms %.4f"%(
                    d['rpmAlvo'], d['thrPedido'], d['thrLido'], d['torqueNm'], d['mapKPa'], d['arSCFM'], d['afr'], d['rms']), flush=True)
        await b.close()
asyncio.run(main())
