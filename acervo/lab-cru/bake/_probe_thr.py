import asyncio, base64, numpy as np
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        await pg.evaluate("() => Bake.sobe('ferrari')")
        for rpm in (1500, 4000, 7000):
            for thr in (0.0, 0.25, 0.5, 1.0, 25.0, 100.0):
                d = await pg.evaluate("(o)=>Bake.cella(o)", {"rpm":rpm,"thr":thr,"seg":0.8,"din":4500,"aquece":1.0})
                x = np.frombuffer(base64.b64decode(d['i16']), dtype='<i2').astype(np.float32)/32768
                rms = float(np.sqrt((x**2).mean()))
                print("rpm %5d thr %6.2f -> rms %.4f  pico %.3f  (%.0f ms)" % (rpm, thr, rms, d['pico'], d['ms']), flush=True)
        await b.close()
asyncio.run(main())
