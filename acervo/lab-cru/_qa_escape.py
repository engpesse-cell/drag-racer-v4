import asyncio, json, numpy as np
from playwright.async_api import async_playwright
CARROS = ["ferrari","ferrari_esp","ferrari_race"]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.mouse.click(640,400); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(8000)
        for carro in CARROS:
            ok = await pg.evaluate("(c)=>MotorLab.boot(c)", carro)
            await pg.wait_for_timeout(7000)
            linha=[]
            for rpm in (3000, 6000):
                await pg.evaluate("""(rpm)=>{const L=LabInercia; L.reset(); L.neutro();
                    clearInterval(window.__fx); window.__fx=setInterval(()=>{L.S.wMot=rpm*2*Math.PI/60;},6);}""", rpm)
                await pg.wait_for_timeout(1600)
                r = await pg.evaluate("()=>MotorLab.pcmCru(10)")
                d = r.get("dados") or []
                if len(d)<4096: linha.append("rpm%s vazio(%s)"%(rpm,len(d))); continue
                x=np.array(d,dtype=float); X=np.abs(np.fft.rfft(x*np.hanning(len(x))))
                f=np.fft.rfftfreq(len(x),1/44100); pw=X**2; tot=pw.sum()+1e-20
                b1k=100*pw[(f>=1000)&(f<3000)].sum()/tot; b3k=100*pw[(f>=3000)&(f<8000)].sum()/tot
                linha.append("rpm%s sim%s | 1-3k %.2f%% 3-8k %.2f%% rms %.3f" % (rpm, r.get('rpm'), b1k, b3k, float(np.sqrt((x**2).mean()))))
            await pg.evaluate("()=>clearInterval(window.__fx)")
            print("%-13s %s" % (carro, " || ".join(linha)))
        print("ERROS", errs[:4]); await b.close()
asyncio.run(main())
