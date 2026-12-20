import asyncio, base64, numpy as np, subprocess, wave
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=lat4", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.mouse.click(640,400); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(9000)
        e=await pg.evaluate("()=>MotorLab.estado()")
        print("AUDIO %s Hz (bloco %s = %.2f ms) | dinâmica %s Hz" % (e['freqMotor'], e['blocoMotor'], e['durBlocoMs'], e['simFreq']))
        fila=[];lat=[]
        for i in range(60):
            e=await pg.evaluate("()=>MotorLab.estado()"); fila.append(e['queued']); lat.append(e['latenciaMs'])
            await pg.wait_for_timeout(100)
        f=np.array(fila)
        print("FILA 6 s: min %d media %.1f max %d | LATENCIA media %.0f ms max %.0f ms" % (f.min(),f.mean(),f.max(),np.mean(lat),np.max(lat)))
        e=await pg.evaluate("()=>MotorLab.estado()")
        print("emendas %s underruns %s" % (e['emendas'], e['underruns']))
        # sanidade de afinacao: 900 rpm -> ordem 4 = 60 Hz ; 3000 rpm -> 200 Hz
        for rpm,esp in ((900,60.0),(3000,200.0)):
            await pg.evaluate("""(rpm)=>{const L=LabInercia; L.reset(); L.neutro();
                clearInterval(window.__fx); window.__fx=setInterval(()=>{L.S.wMot=rpm*2*Math.PI/60;},6);}""", rpm)
            await pg.wait_for_timeout(1800)
            r=await pg.evaluate("()=>MotorLab.pcmCru(8)")
            x=np.array(r.get('dados') or [],dtype=float)
            if len(x)<8192: print(" rpm",rpm,"PCM curto"); continue
            n=min(32768,len(x)); X=np.abs(np.fft.rfft(x[:n]*np.hanning(n))); fr=np.fft.rfftfreq(n,1/44100)
            m=(fr>30)&(fr<400); pico=fr[m][np.argmax(X[m]**2)]
            print(" rpm %d: pico %.1f Hz | ordem 4 esperada %.1f Hz | erro %.2f%% | sim reporta %s rpm" % (rpm, pico, esp, 100*abs(pico-esp)/esp, r.get('rpm')))
        await pg.evaluate("()=>clearInterval(window.__fx)")
        g=asyncio.create_task(pg.evaluate("()=>MotorLab.grava(5000)"))
        await pg.wait_for_timeout(5600); b64=await g
        open('/root/lab-cru/_saida_lab4.webm','wb').write(base64.b64decode(b64))
        print("ERROS", errs[:4]); await b.close()
    subprocess.run("ffmpeg -y -v error -i /root/lab-cru/_saida_lab4.webm -ac 1 -ar 44100 /root/lab-cru/_saida_lab4.wav", shell=True)
    w=wave.open('/root/lab-cru/_saida_lab4.wav'); fs=w.getframerate()
    x=np.frombuffer(w.readframes(w.getnframes()),dtype='int16').astype(float)/32768
    d=np.abs(np.diff(x)); lim=np.percentile(d,99.9)*3; idx=np.where(d>lim)[0]
    print("SAIDA: %.1f s | cliques %d = %.1f/s (antes da correcao 1,0/s; gravacao do dono 13,6/s)" % (len(x)/fs, len(idx), len(idx)/(len(x)/fs)))
    if len(idx)>5:
        g2=np.diff(idx)/fs; print("  espacamento mediano %.4f s = %.1f Hz" % (np.median(g2), 1/np.median(g2)))
    run=0;runs=0
    for i in range(1,len(x)):
        if x[i]==x[i-1]: run+=1
        else:
            if run>=3: runs+=1
            run=0
    hop=int(fs*0.005); env=np.array([np.sqrt((x[i:i+hop]**2).mean()) for i in range(0,len(x)-hop,hop)])
    print("  congelados %d | quadros 5ms abaixo de 25%% da mediana: %.1f%%" % (runs, 100*(env<np.median(env)*0.25).mean()))
asyncio.run(main())
