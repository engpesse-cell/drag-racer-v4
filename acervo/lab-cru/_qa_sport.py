import asyncio, json, numpy as np
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width":1280,"height":800})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:160]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=sport", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(11000)
        for carro in ("ferrari","ferrari_sport"):
            ok = await pg.evaluate("(c) => MotorLab.boot(c)", carro)
            await pg.wait_for_timeout(6000)
            for rpm in (900, 3000):
                await pg.evaluate("""(rpm) => { const L=LabInercia; L.reset(); L.neutro();
                    clearInterval(window.__fx); window.__fx = setInterval(() => { L.S.wMot = rpm*2*Math.PI/60; }, 6); }""", rpm)
                await pg.wait_for_timeout(1500)
                r = await pg.evaluate("() => MotorLab.pcmCru(12)")
                d = r.get("dados") or []
                if len(d) < 4096: print(carro, rpm, "vazio"); continue
                x=np.array(d,dtype=float); X=np.abs(np.fft.rfft(x*np.hanning(len(x))))
                f=np.fft.rfftfreq(len(x),1/44100); p=X**2; tot=p.sum()+1e-20
                bandas={"<80":(0,80),"80-160":(80,160),"160-400":(160,400),"400-1k":(400,1000),"1k-3k":(1000,3000),"3k-8k":(3000,8000)}
                print("%-14s rpm %s sim %-5s | %s | rms %.3f" % (carro, rpm, r.get('rpm'),
                    json.dumps({k:round(100*p[(f>=a)&(f<b)].sum()/tot,1) for k,(a,b) in bandas.items()}, ensure_ascii=False),
                    float(np.sqrt((x**2).mean()))))
            await pg.evaluate("() => clearInterval(window.__fx)")
        print("ERROS", errs[:4])
        await b.close()
asyncio.run(main())
