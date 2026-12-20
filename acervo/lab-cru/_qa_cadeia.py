import asyncio, base64, subprocess, wave, numpy as np
from playwright.async_api import async_playwright
def bandas(p):
    w=wave.open(p); fs=w.getframerate()
    x=np.frombuffer(w.readframes(w.getnframes()),dtype='int16').astype(float)/32768
    X=np.abs(np.fft.rfft(x[:65536]*np.hanning(min(65536,len(x))))); f=np.fft.rfftfreq(min(65536,len(x)),1/fs); pw=X**2; tot=pw.sum()+1e-20
    B={"<110":(0,110),"110-400":(110,400),"400-1k":(400,1000),"1k-3k":(1000,3000),"3k-4.5k":(3000,4500),">4.5k":(4500,20000)}
    return {k: round(100*pw[(f>=a)&(f<b)].sum()/tot,1) for k,(a,b) in B.items()}, round(20*np.log10(np.sqrt((x**2).mean())+1e-12),1), float(np.abs(x).max())
async def main():
    async with async_playwright() as p:
        nav=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await nav.new_page(viewport={"width":900,"height":700})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:170]))
        pg.on("console", lambda m: errs.append("console:"+m.text[:130]) if m.type=="error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(450,300); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(7000); await pg.keyboard.down("Space"); await pg.wait_for_timeout(2500)
        print("perfil atual:", await pg.evaluate("()=>MotorLab.perfilAtual()"))
        for perfil in ("notebook","estudio"):
            await pg.evaluate("(p)=>MotorLab.perfil(p)", perfil)
            await pg.wait_for_timeout(900)
            b64=await pg.evaluate("()=>MotorLab.grava(2500)")
            arq='/root/lab-cru/_cadeia_%s.webm' % perfil
            open(arq,'wb').write(base64.b64decode(b64))
            subprocess.run("ffmpeg -y -v error -i %s -ac 1 -ar 48000 %s.wav" % (arq, arq), shell=True)
            bb,rms,pico=bandas(arq+'.wav')
            print("  %-9s %s | rms %.1f dBFS | pico %.3f" % (perfil, bb, rms, pico))
        print("ERROS:", errs[:5])
        await nav.close()
asyncio.run(main())
