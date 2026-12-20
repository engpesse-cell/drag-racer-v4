import asyncio, base64
import numpy as np
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        await pg.evaluate("() => Bake.sobe('ferrari')")
        for g in range(0, 8):
            d = await pg.evaluate("(o)=>Bake.cella(o)", {"rpm":0,"thr":0.5,"seg":1.0,"din":4500,"aquece":0.8,"dyno":1000,"gear":g})
            x = np.frombuffer(base64.b64decode(d['i16']), dtype='<i2').astype(np.float32)/32768
            X=np.abs(np.fft.rfft(x*np.hanning(len(x)))); f=np.fft.rfftfreq(len(x),1/d['taxa'])
            banda=(f>25)&(f<9000); pk=float(f[banda][np.argmax(X[banda])])
            tot=(X**2).sum(); alto=float((X[(f>=1000)&(f<6000)]**2).sum()/tot*100)
            ratio = d['rpmMedio']/1000.0
            print("marcha %d -> motor %7.1f rpm (relação %.2f) | afr %5.2f ar %6.1f | rms %.3f | pico %5.0f Hz ordem %4.1f | 1-6kHz %5.2f%%"%(
                g, d['rpmMedio'], ratio, d['afr'], d['ar'], d['rms'], pk, pk/(d['rpmMedio']/60 or 1), alto), flush=True)
        await b.close()
asyncio.run(main())
