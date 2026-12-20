import asyncio, base64, json, numpy as np, subprocess, wave
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=lat2", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.mouse.click(640,400); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(9000)
        e=await pg.evaluate("()=>MotorLab.estado()")
        print("TAXA DA FONTE: %s Hz | bloco %s amostras = %.2f ms de audio" % (e['freqMotor'], e['blocoMotor'], e['durBlocoMs']))
        fila=[]; lat=[]
        for i in range(60):
            e=await pg.evaluate("()=>MotorLab.estado()")
            fila.append(e['queued']); lat.append(e['latenciaMs'])
            await pg.wait_for_timeout(100)
        f=np.array(fila); print("FILA em 6 s: min %d  media %.1f  max %d  (antes: 0..40)" % (f.min(), f.mean(), f.max()))
        e=await pg.evaluate("()=>MotorLab.estado()")
        print("LATENCIA = fila x bloco: media %.0f ms  max %.0f ms  (antes: ate 929 ms)" % (np.mean(lat), np.max(lat)))
        print("EMENDAS %s | UNDERUNS %s | blocos %s" % (e['emendas'], e['underruns'], e['blocos']))
        # captura da propria saida em rpm fixo (mesmas condicoes da gravacao do dono)
        await pg.evaluate("""()=>{const L=LabInercia; L.reset(); L.neutro();
            clearInterval(window.__fx); window.__fx=setInterval(()=>{L.S.wMot=900*2*Math.PI/60;},6);}""")
        await pg.wait_for_timeout(2000)
        g=asyncio.create_task(pg.evaluate("()=>MotorLab.grava(5000)"))
        await pg.wait_for_timeout(5600)
        b64=await g
        open('/root/lab-cru/_saida_lab2.webm','wb').write(base64.b64decode(b64))
        await pg.evaluate("()=>clearInterval(window.__fx)")
        print("ERROS", errs[:4]); await b.close()
    subprocess.run("ffmpeg -y -v error -i /root/lab-cru/_saida_lab2.webm -ac 1 -ar 44100 /root/lab-cru/_saida_lab2.wav", shell=True)
    w=wave.open('/root/lab-cru/_saida_lab2.wav'); fs=w.getframerate()
    x=np.frombuffer(w.readframes(w.getnframes()),dtype='int16').astype(float)/32768
    d=np.abs(np.diff(x)); lim=np.percentile(d,99.9)*3; idx=np.where(d>lim)[0]
    print("SAIDA NOVA: %.1f s | cliques %d (%.1f/s | antes 1,0/s | gravacao do dono 13,6/s)" % (len(x)/fs, len(idx), len(idx)/(len(x)/fs)))
    if len(idx)>5:
        g=np.diff(idx)/fs; print("  espacamento mediano %.4f s = %.1f Hz" % (np.median(g), 1/np.median(g)))
    run=0; runs=0
    for i in range(1,len(x)):
        if x[i]==x[i-1]: run+=1
        else:
            if run>=3: runs+=1
            run=0
    print("  trechos congelados: %d (antes 19073 na gravacao do dono)" % runs)
asyncio.run(main())
