import asyncio, time, numpy as np
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=custo", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.wait_for_timeout(1000)  # SEM som ligado: pump parado, mede so o custo do es_render
        for hz in (4500, 2000, 1200, 800):
            await pg.evaluate("(h)=>MotorLab.setFreq(h)", hz)
            await pg.wait_for_timeout(1200)
            t0=time.time(); r=await pg.evaluate("()=>MotorLab.pcmCru(10)"); dt=time.time()-t0
            x=np.array(r.get('dados') or [],dtype=float)
            if len(x)<8192: print(hz,"vazio"); continue
            n=min(32768,len(x)); X=np.abs(np.fft.rfft(x[:n]*np.hanning(n))); f=np.fft.rfftfreq(n,1/44100); p=X**2; tot=p.sum()+1e-20
            b13=100*p[(f>=1000)&(f<3000)].sum()/tot; b38=100*p[(f>=3000)&(f<8000)].sum()/tot
            rms=float(np.sqrt((x**2).mean()))
            print("sim_freq %4d Hz: 10 blocos em %5.0f ms => %.1f ms/bloco (%.0f%% de 23,2 ms) | rms %.3f | 1-3k %.2f%% | 3-8k %.2f%% | rpm %s" % (
                hz, dt*1000, dt*1000/10, dt*1000/10/23.2*100, rms, b13, b38, r.get('rpm')))
        await b.close()
asyncio.run(main())
