import asyncio, base64, wave, os
import numpy as np
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        info = await pg.evaluate("() => Bake.sobe('ferrari')")
        print("boot:", info)
        for rpm, thr in ((900,0.04),(3000,0.5),(6000,1.0)):
            d = await pg.evaluate("(o)=>Bake.cella(o)", {"rpm":rpm,"thr":thr,"seg":1.6,"din":4500})
            x = np.frombuffer(base64.b64decode(d['i16']), dtype='<i2').astype(np.float32)/32768
            X=np.abs(np.fft.rfft(x*np.hanning(len(x)))); f=np.fft.rfftfreq(len(x),1/d['taxa'])
            tot=(X**2).sum(); faixa=lambda a,z: float((X[(f>=a)&(f<z)]**2).sum()/tot*100)
            banda=(f>25)&(f<9000); picoHz=float(f[banda][np.argmax(X[banda])])
            ordem = picoHz/(d['rpmMedio']/60)
            print("rpm %5d thr %.2f -> med %6.1f | afr %5.2f ar %6.1f scfm freio %5.1f | rms %.3f | pico %.0f Hz ordem %.1f | <300Hz %4.1f%% 1-6kHz %4.2f%%"%(
                rpm, thr, d['rpmMedio'], d['afr'], d['ar'], d['freio'], d['rms'], picoHz, ordem, faixa(20,300), faixa(1000,6000)), flush=True)
            with wave.open('/root/lab-cru/bake/teste_%d_%d.wav'%(rpm,int(thr*100)),'wb') as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(d['taxa'])
                w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes())
        print("ERROS:", errs)
        await b.close()
asyncio.run(main())
