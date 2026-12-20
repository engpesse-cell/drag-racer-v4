import asyncio, numpy as np
from playwright.async_api import async_playwright
def ciclo(x, fs=44100):
    n=min(65536,len(x)); X=np.abs(np.fft.rfft(x[:n]*np.hanning(n))); f=np.fft.rfftfreq(n,1/fs)
    m=(f>30)&(f<400); f0=f[m][np.argmax(X[m]**2)]
    P=int(round(fs/f0)); ciclos=[x[i*P:(i+1)*P] for i in range(1, len(x)//P)]
    ciclos=[c for c in ciclos if len(c)==P]
    if len(ciclos)<3: return f0,P,None
    base=ciclos[0]; cors=[]
    for c in ciclos[1:]:
        a=base-base.mean(); b=c-c.mean()
        cors.append(float((a*b).sum()/np.sqrt((a*a).sum()*(b*b).sum())))
    return f0,P,float(np.mean(cors))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":900,"height":700})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(450,300); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(6000)
        # o lab manda rpm para o som; neutralizo a fisica para comandar o audio direto
        await pg.evaluate("()=>{ window.__freio=setInterval(()=>{ LabInercia.neutro(); }, 5); }")
        print("A) REPETICAO DO CICLO  (1,000 = ciclo identico = soa loop; <0,95 = variacao real)")
        for rpm in (900, 1800, 3000):
            await pg.evaluate("(r)=>{ clearInterval(window.__tick); window.__tick=setInterval(()=>MotorLab.tick({rpm:r,pedal:0.0}),8); }", rpm)
            await pg.wait_for_timeout(1800)
            r=await pg.evaluate("()=>MotorLab.pcmCru(50)")
            x=np.array(r.get('dados') or [],dtype=float)
            if len(x)<4096: print("  rpm %s: PCM curto (%d)"%(rpm,len(x))); continue
            f0,P,cor=ciclo(x)
            print("  rpm %4d (sim %s): f0 %.1f Hz, periodo %s amostras, correlacao entre ciclos consecutivos %s" % (
                rpm, r.get('rpm'), f0, P, round(cor,5) if cor is not None else 'n/d'))
        print("B) ATRASO DO SOM NUM DEGRAU 900 -> 5000 rpm")
        await pg.evaluate("()=>{ clearInterval(window.__tick); window.__tick=setInterval(()=>MotorLab.tick({rpm:900,pedal:0.2}),8); }")
        await pg.wait_for_timeout(1500)
        d=await pg.evaluate("""async ()=>{
            const t=[], alvo=[], sim=[];
            const t0=performance.now();
            let alvoRpm=900;
            clearInterval(window.__tick);
            window.__tick=setInterval(()=>MotorLab.tick({rpm:alvoRpm,pedal:0.85}),8);
            setTimeout(()=>{alvoRpm=5000;},400);
            while(performance.now()-t0 < 2600){
                t.push(+(performance.now()-t0).toFixed(0));
                alvo.push(alvoRpm);
                sim.push(MotorLab.estado().rpmSim);
                await new Promise(r=>setTimeout(r,20));
            }
            clearInterval(window.__tick);
            return {t,alvo,sim};}""")
        t=np.array(d['t'],float); al=np.array(d['alvo'],float); si=np.array(d['sim'],float)
        ok=~np.isnan(si)
        print("  amostras: %d | sim rpm inicial %.0f | sim rpm final %.0f (alvo 5000)" % (ok.sum(), si[ok][0], si[ok][-1]))
        def tq(pct, base=900.0, fim=5000.0):
            lim=base+(fim-base)*pct; idx=np.where(si>=lim)[0]
            return float(t[idx[0]]) if len(idx) else float('nan')
        t63=tq(.63); t90=tq(.90)
        print("  o som chega a 63%% do degrau em %s ms e a 90%% em %s ms (a partir do degrau em t=400 ms)" % (
            ('%.0f'%(t63-400)) if t63==t63 else 'n/d', ('%.0f'%(t90-400)) if t90==t90 else 'n/d'))
        # correlacao cruzada alvo x som (so a janela pos-degrau)
        melhor=(-9,0); n=min(len(al),len(si))
        for lag in range(0,50):
            a=al[:n-lag]; s=si[lag:n]
            a=a-a.mean(); s=s-s.mean()
            if len(a)<10 or (a*a).sum()<=0 or (s*s).sum()<=0: continue
            c=float((a*s).sum()/np.sqrt((a*a).sum()*(s*s).sum()))
            if c>melhor[0]: melhor=(c,lag*20)
        print("  ATRASO por correlacao cruzada alvo x som: %d ms (correlacao %.3f)" % (melhor[1], melhor[0]))
        print("  buffer de audio nesse instante: %s ms | fila %s" % (
            (await pg.evaluate("()=>MotorLab.estado().latenciaMs")), (await pg.evaluate("()=>MotorLab.estado().queued"))))
        await pg.evaluate("()=>clearInterval(window.__freio)")
        await b.close()
asyncio.run(main())
