import asyncio, base64
import numpy as np
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        print("boot:", await pg.evaluate("() => Bake.sobe('ferrari')"))
        for dyno, thr in ((900,0.04),(3000,0.5),(6000,1.0),(8500,1.0)):
            d = await pg.evaluate("(o)=>Bake.cella(o)", {"rpm":dyno,"thr":thr,"seg":1.6,"din":4500,"aquece":0.8,"dyno":dyno})
            x = np.frombuffer(base64.b64decode(d['i16']), dtype='<i2').astype(np.float32)/32768
            X=np.abs(np.fft.rfft(x*np.hanning(len(x)))); f=np.fft.rfftfreq(len(x),1/d['taxa'])
            tot=(X**2).sum(); alto=float((X[(f>=1000)&(f<6000)]**2).sum()/tot*100)
            banda=(f>25)&(f<9000); pHz=float(f[banda][np.argmax(X[banda])])
            print("dyno %5d thr %.2f -> rpm %6.1f | afr %5.2f ar %7.1f | rms %.3f | pico %5.0f Hz ordem %4.1f | 1-6kHz %5.2f%%"%(
                dyno, thr, d['rpmMedio'], d['afr'], d['ar'], d['rms'], pHz, pHz/(d['rpmMedio']/60 or 1), alto), flush=True)
        print("ERROS:", errs)
        await b.close()
asyncio.run(main())
