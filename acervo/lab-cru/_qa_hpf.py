import asyncio, base64, subprocess, wave, numpy as np
from playwright.async_api import async_playwright
def med(p):
    w=wave.open(p); fs=w.getframerate()
    x=np.frombuffer(w.readframes(w.getnframes()),dtype='int16').astype(float)/32768
    if len(x)<4096: return None
    X=np.abs(np.fft.rfft(x[:32768]*np.hanning(min(32768,len(x))))); f=np.fft.rfftfreq(min(32768,len(x)),1/fs); pw=X**2; tot=pw.sum()+1e-20
    return (round(20*np.log10(np.sqrt((x**2).mean())+1e-12),1),
            round(100*pw[(f>=0)&(f<110)].sum()/tot,1), round(100*pw[(f>=110)&(f<400)].sum()/tot,1))
async def main():
    async with async_playwright() as p:
        nav=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await nav.new_page(viewport={"width":900,"height":700})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(450,300); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(7000)
        await pg.evaluate("()=>{LabInercia.reset(); LabInercia.neutro();}")
        await pg.wait_for_timeout(2000)
        for perfil in ("notebook","estudio","fone"):
            await pg.evaluate("(p)=>MotorLab.perfil(p)", perfil)
            await pg.wait_for_timeout(700)
            b64=await pg.evaluate("()=>MotorLab.grava(2200)")
            a='/root/lab-cru/_hpf_%s.webm'%perfil
            open(a,'wb').write(base64.b64decode(b64))
            subprocess.run("ffmpeg -y -v error -i %s -ac 1 -ar 48000 %s.wav"%(a,a), shell=True)
            m=med(a+'.wav')
            print("  idelo, perfil %-9s rms %s dBFS | <110 Hz %s%% | 110-400 Hz %s%%" % ((perfil,)+m if m else (perfil,'-','-','-')))
        print("ERROS:", errs[:4]); await nav.close()
asyncio.run(main())
