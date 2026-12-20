import asyncio, base64, json, numpy as np
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=lat", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.mouse.click(640,400); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(9000)
        d=await pg.evaluate("()=>{const e=MotorLab.estado();return {freq:e.diag&&e.diag.freq, sr:window.__ctxAudio?window.__ctxAudio.sampleRate:null, diag:e.diag}}")
        print("sim freq:", d['freq'], "| diag.freq:", d['diag'].get('freq') if d['diag'] else None)
        ctx=await pg.evaluate("""()=>{const c=window.__ctxAudio||null; if(!c) {const n=MotorLab; return 'sem ctx exposto';}
            return {sr:c.sampleRate, base:+((c.baseLatency||0)*1000).toFixed(1), out:+((c.outputLatency||0)*1000).toFixed(1), estado:c.state, buf: (c.baseLatency+ (c.outputLatency||0))*1000};}""")
        print("contexto:", json.dumps(ctx))
        # fila ao longo de 4 s
        amostras=[]
        for i in range(12):
            e=await pg.evaluate("()=>MotorLab.estado()")
            amostras.append((e['queued'], e['msBlock'], e['blocos']))
            await pg.wait_for_timeout(330)
        print("fila (queued, msBlock, blocos):", amostras)
        # taxa real do PCM: rpm fixo 900 -> ordem 4 deve dar 60 Hz
        await pg.evaluate("""()=>{const L=LabInercia; L.reset(); L.neutro();
            clearInterval(window.__fx); window.__fx=setInterval(()=>{L.S.wMot=900*2*Math.PI/60;},6);}""")
        await pg.wait_for_timeout(1500)
        r=await pg.evaluate("()=>MotorLab.pcmCru(8)")
        x=np.array(r.get('dados') or [],dtype=float)
        if len(x)>4096:
            X=np.abs(np.fft.rfft(x[:32768]*np.hanning(min(32768,len(x))))); f=np.fft.rfftfreq(min(32768,len(x)),1/44100)
            m=(f>20)&(f<200); f0=f[m][np.argmax(X[m]**2)]
            print("PCM: pico %.2f Hz (se amostrado a 44.1k => ordem 4 a %.0f rpm; se a 4500 Hz => %.0f rpm)" % (f0, f0*15, f0*15/9.8))
            print("     => taxa implicita para 900 rpm: %.0f Hz" % (f0/60*44100))
        # grava a propria saida em rpm fixo para contar cliques
        g=asyncio.create_task(pg.evaluate("()=>MotorLab.grava(4000)"))
        await pg.wait_for_timeout(4600)
        b64=await g
        if b64:
            open('/root/lab-cru/_saida_lab.webm','wb').write(base64.b64decode(b64)); print("gravado _saida_lab.webm")
        await pg.evaluate("()=>clearInterval(window.__fx)")
        print("ERROS", errs[:4]); await b.close()
asyncio.run(main())
