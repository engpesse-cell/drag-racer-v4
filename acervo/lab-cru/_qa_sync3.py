import asyncio, numpy as np
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        nav=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await nav.new_page(viewport={"width":900,"height":700})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(450,300); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(6000)
        await pg.evaluate("()=>{LabInercia.reset(); LabInercia.neutro();}")
        await pg.wait_for_timeout(1500)
        await pg.keyboard.down("Space")
        dados=[]
        for i in range(30):
            d=await pg.evaluate("()=>({s:(LabInercia.S? LabInercia.S.rpmAlvo:null), a:MotorLab.estado().rpmSim, l:MotorLab.estado().latenciaMs})")
            dados.append(d)
            await pg.wait_for_timeout(100)
        await pg.keyboard.up("Space")
        al=np.array([d['s'] if d['s'] is not None else np.nan for d in dados],float)
        si=np.array([d['a'] for d in dados],float)
        dif=al-si
        print("DEPOIS DA CORRECAO (lead 2500 rpm / 0,12 s)")
        print("  alvo: %s" % [int(v) for v in al[:14] if not np.isnan(v)])
        print("  som : %s" % [int(v) for v in si[:14]])
        print("  diferenca alvo-som: media %.0f rpm | max %.0f rpm | max absoluto %.0f" % (np.nanmean(dif), np.nanmax(dif), np.nanmax(np.abs(dif))))
        print("  buffer: %s ms" % [d['l'] for d in dados[:6]])
        # repeticao do ciclo na lenta (natural)
        await pg.evaluate("()=>{LabInercia.reset(); LabInercia.neutro();}")
        await pg.wait_for_timeout(2500)
        partes=[]
        for k in range(4):
            r=await pg.evaluate("()=>MotorLab.pcmCru(60)")
            x=np.array(r.get('dados') or [],dtype=float)
            if len(x)>4096: partes.append(x)
            await pg.wait_for_timeout(200)
        x=np.concatenate(partes)
        n=4096; f0s=[]
        for i in range(0,len(x)-n,n):
            s=x[i:i+n]*np.hanning(n); X=np.abs(np.fft.rfft(s)); f=np.fft.rfftfreq(n,1/44100)
            m=(f>40)&(f<400); f0s.append(f[m][np.argmax(X[m]**2)])
        f0s=np.array(f0s)
        P=int(round(44100/np.median(f0s)))
        cis=[x[i*P:(i+1)*P] for i in range(1,len(x)//P)]; cis=[c for c in cis if len(c)==P]
        cors=[]
        for i in range(1,len(cis)):
            a=cis[i-1]-cis[i-1].mean(); bb=cis[i]-cis[i].mean()
            cors.append(float((a*bb).sum()/np.sqrt((a*a).sum()*(bb*bb).sum())))
        rr=[float(np.sqrt((c**2).mean())) for c in cis]
        print("MARCHA LENTA: f0 %.1f Hz desvio %.2f%% | correlacao entre ciclos %.3f | rms por ciclo varia %.1f%%" % (
            f0s.mean(), 100*f0s.std()/f0s.mean(), np.mean(cors), 100*np.std(rr)/np.mean(rr)))
        await nav.close()
asyncio.run(main())
