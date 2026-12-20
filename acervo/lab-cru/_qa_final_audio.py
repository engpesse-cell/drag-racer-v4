import asyncio, base64, json, subprocess, wave, numpy as np
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:160]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=final", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        print("VAZAO:", json.dumps(await pg.evaluate("()=>MotorLab.banco(3000)")))
        await pg.mouse.click(640,400); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(9000)
        e=await pg.evaluate("()=>MotorLab.estado()")
        print("bloco %s = %.2f ms | alvo 6 blocos => latencia alvo %.0f ms" % (e['blocoMotor'], e['durBlocoMs'], 6*e['durBlocoMs']))
        q=[]
        for i in range(40):
            e=await pg.evaluate("()=>MotorLab.estado()"); q.append((e['queued'], e['latenciaMs'], e['falhou']))
            await pg.wait_for_timeout(100)
        f=np.array([x[0] for x in q]); lat=np.array([x[1] for x in q])
        print("FILA 4 s: min %d media %.1f max %d | LATENCIA media %.0f ms max %.0f ms | falha %r" % (f.min(),f.mean(),f.max(),lat.mean(),lat.max(), q[-1][2]))
        s=await pg.evaluate("()=>MotorLab.estado().stats")
        print("worklet: recebidos %s tocados %s descartados %s underruns %s emendas %s" % (
            s.get('recebidos'), s.get('played'), s.get('descartados'), s.get('underruns'), s.get('emendas')))
        # espectro intacto?
        await pg.evaluate("""()=>{const L=LabInercia; L.reset(); L.neutro();
            clearInterval(window.__fx); window.__fx=setInterval(()=>{L.S.wMot=3000*2*Math.PI/60;},6);}""")
        await pg.wait_for_timeout(1800)
        r=await pg.evaluate("()=>MotorLab.pcmCru(10)")
        x=np.array(r.get('dados') or [],dtype=float)
        n=min(32768,len(x)); X=np.abs(np.fft.rfft(x[:n]*np.hanning(n))); fr=np.fft.rfftfreq(n,1/44100); p=X**2; tot=p.sum()+1e-20
        print("espectro a 3000 rpm: pico %.1f Hz (ordem 4 = 200) | <80 %s%% 80-160 %.1f%% 160-400 %.1f%% 400-1k %.1f%% 1-3k %.2f%%" % (
            fr[np.argmax(p)], round(100*p[fr<80].sum()/tot,1), 100*p[(fr>=80)&(fr<160)].sum()/tot,
            100*p[(fr>=160)&(fr<400)].sum()/tot, 100*p[(fr>=400)&(fr<1000)].sum()/tot,
            100*p[(fr>=1000)&(fr<3000)].sum()/tot))
        g=asyncio.create_task(pg.evaluate("()=>MotorLab.grava(5000)"))
        await pg.wait_for_timeout(5600); b64=await g
        open('/root/lab-cru/_saida_final.webm','wb').write(base64.b64decode(b64))
        await pg.evaluate("()=>clearInterval(window.__fx)")
        print("ERROS JS:", errs[:4]); await b.close()
    subprocess.run("ffmpeg -y -v error -i /root/lab-cru/_saida_final.webm -ac 1 -ar 44100 /root/lab-cru/_saida_final.wav", shell=True)
    w=wave.open('/root/lab-cru/_saida_final.wav'); fs=w.getframerate()
    x=np.frombuffer(w.readframes(w.getnframes()),dtype='int16').astype(float)/32768
    d=np.abs(np.diff(x)); lim=np.percentile(d,99.9)*3; idx=np.where(d>lim)[0]
    print("SAIDA FINAL: cliques %d = %.1f/s (antes 1,0/s | gravacao do dono 13,6/s)" % (len(idx), len(idx)/(len(x)/fs)))
    run=0; runs=0
    for i in range(1,len(x)):
        if x[i]==x[i-1]: run+=1
        else:
            if run>=3: runs+=1
            run=0
    hop=int(fs*0.005); env=np.array([np.sqrt((x[i:i+hop]**2).mean()) for i in range(0,len(x)-hop,hop)])
    print("  congelados %d | frames 5ms abaixo de 25%% da mediana: %.1f%%" % (runs, 100*(env<np.median(env)*0.25).mean()))
asyncio.run(main())
