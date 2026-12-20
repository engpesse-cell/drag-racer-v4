import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        await pg.evaluate("() => Bake.sobe('ferrari')")
        d = await pg.evaluate("() => Bake.partida(0.06)")
        for a in d['amostras']:
            print("%-9s t=%5.2f rpm %6.0f | afr %6.2f | ar %7.1f scfm | torque %6.0f Nm" % (a['fase'], a['t'], a['rpm'], a['afr'], a['ar'], a['tq']))
        print("ERROS:", errs)
        await b.close()
asyncio.run(main())
