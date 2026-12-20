import asyncio, base64
import numpy as np
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        await pg.evaluate("() => Bake.sobe('ferrari')")
        for rpm, thr in ((900,0.04),(1500,0.5),(3000,1.0),(6000,1.0),(8500,0.7)):
            d = await pg.evaluate("(o)=>Bake.fixa(o)", {"rpm":rpm,"thr":thr,"seg":1.6,"din":4500,"freio0":0})
            x = np.frombuffer(base64.b64decode(d['i16']), dtype='<i2').astype(np.float32)/32768
            X=np.abs(np.fft.rfft(x*np.hanning(len(x)))); f=np.fft.rfftfreq(len(x),1/d['taxa'])
            tot=(X**2).sum()+1e-12; o4=d['rpmMedio']/60*4
            e4=float((X[(f>=o4*0.94)&(f<o4*1.06)]**2).sum()/tot*100)
            alto=float((X[(f>=1000)&(f<6000)]**2).sum()/tot*100)
            print("alvo %5d thr %.2f -> med %6.1f (erro %+5.1f%%) | freio %5.1f | afr %5.2f ar %6.1f | rms %.3f | ordem4 %5.1f%% | >1kHz %5.2f%%"%(
                rpm, thr, d['rpmMedio'], (d['rpmMedio']/rpm-1)*100, d['freio'], d['afr'], d['ar'], d['rms'], e4, alto), flush=True)
        print("ERROS:", errs)
        await b.close()
asyncio.run(main())
