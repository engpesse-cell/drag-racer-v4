import asyncio, numpy as np
from playwright.async_api import async_playwright
def janelas(x, fs=44100, n=2048):
    out=[]
    for i in range(0, len(x)-n, n):
        s=x[i:i+n]*np.hanning(n)
        X=np.abs(np.fft.rfft(s)); f=np.fft.rfftfreq(n,1/fs)
        m=(f>40)&(f<400)
        out.append(f[m][np.argmax(X[m]**2)])
    return np.array(out)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":900,"height":700})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(450,300); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(6000)
        # MARCHA LENTA NATURAL: ponto morto, sem pedal -> o lab pede 900 rpm e o sim segura 900
        await pg.evaluate("()=>{LabInercia.reset(); LabInercia.neutro();}")
        await pg.wait_for_timeout(2500)
        e=await pg.evaluate("()=>LabInercia.estado ? LabInercia.estado() : null")
        print("estado no neutro:", e if e else "(sem estado exposto)")
        longos=[]
        for k in range(4):
            r=await pg.evaluate("()=>MotorLab.pcmCru(60)")
            x=np.array(r.get('dados') or [],dtype=float)
            if len(x)>4096: longos.append(x); 
            if k==0: print("  pcm %d amostras | sim rpm %s" % (len(x), r.get('rpm')))
            await pg.wait_for_timeout(250)
        if not longos: print("sem captura"); await b.close(); return
        x=np.concatenate(longos)
        f0=janelas(x, 44100, 4096)
        f0=f0[f0>40]
        print("MARCHA LENTA: %d janelas de %.0f ms | f0 media %.2f Hz | desvio %.2f Hz = %.3f%% | min %.1f max %.1f" % (
            len(f0), 4096/44100*1000, f0.mean(), f0.std(), 100*f0.std()/f0.mean(), f0.min(), f0.max()))
        # correlacao entre ciclos consecutivos
        P=int(round(44100/f0.mean())); print("  periodo %d amostras (%.1f ms)" % (P, P/44100*1000))
        cis=[x[i*P:(i+1)*P] for i in range(1,len(x)//P)]
        cis=[c for c in cis if len(c)==P]
        cors=[]
        for i in range(1,len(cis)):
            a=cis[i-1]-cis[i-1].mean(); b=cis[i]-cis[i].mean()
            cors.append(float((a*b).sum()/np.sqrt((a*a).sum()*(b*b).sum())))
        print("  correlacao entre ciclos consecutivos: media %.4f | min %.4f | max %.4f (1,000 = loop perfeito)" % (
            np.mean(cors), np.min(cors), np.max(cors)))
        # variacao de nivel entre ciclos (rugosidade de combustao)
        rr=[float(np.sqrt((c**2).mean())) for c in cis]
        print("  rms por ciclo: media %.5f | desvio %.5f = %.2f%% (combustao real varia 2-5%%)" % (
            np.mean(rr), np.std(rr), 100*np.std(rr)/np.mean(rr)))
        # B) atraso conta-giro x som durante aceleracao
        await pg.keyboard.down("Space")
        dados=[]
        for i in range(28):
            d=await pg.evaluate("()=>({a:MotorLab.estado().rpmSim, s:(LabInercia.S? LabInercia.S.rpmAlvo:null), l:MotorLab.estado().latenciaMs})")
            dados.append((i, d['a'], d['s'], d['l']))
            await pg.wait_for_timeout(100)
        await pg.keyboard.up("Space")
        al=np.array([d[2] if d[2] is not None else np.nan for d in dados],float)
        si=np.array([d[1] for d in dados],float)
        print("ACELERANDO (amostras de 100 ms): alvo do conta-giro -> som")
        print("  alvo: %s" % [int(v) for v in al[:14] if not np.isnan(v)])
        print("  som : %s" % [int(v) for v in si[:14]])
        dif=al-si
        print("  diferenca media alvo-som: %.0f rpm (max %.0f)" % (np.nanmean(dif), np.nanmax(dif)))
        await b.close()
asyncio.run(main())
