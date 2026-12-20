import asyncio, numpy as np
from playwright.async_api import async_playwright
def ciclo(x, fs=44100):
    n=min(65536,len(x)); X=np.abs(np.fft.rfft(x[:n]*np.hanning(n))); f=np.fft.rfftfreq(n,1/fs)
    m=(f>30)&(f<400); f0=f[m][np.argmax(X[m]**2)]
    P=int(round(fs/f0)); ciclos=[x[i*P:(i+1)*P] for i in range(1, min(12, len(x)//P))]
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
        # ---------- A) O SOM DE BAIXA E UM LOOP? correlacao entre ciclos consecutivos ----------
        print("A) REPETICAO DO CICLO (1,000 = identico, loop; <0,95 = variacao real)")
        for rpm in (900, 1800, 3000):
            await pg.evaluate("""(rpm)=>{const L=LabInercia; L.reset(); L.neutro();
                clearInterval(window.__fx); window.__fx=setInterval(()=>{L.S.wMot=rpm*2*Math.PI/60;},6);}""", rpm)
            await pg.wait_for_timeout(1500)
            r=await pg.evaluate("()=>MotorLab.pcmCru(40)")
            x=np.array(r.get('dados') or [],dtype=float)
            if len(x)<8192: print("  rpm %s: PCM curto (%d)"%(rpm,len(x))); continue
            f0,P,cor=ciclo(x)
            print("  rpm %4d (sim %s): fundamental %.1f Hz, periodo %s amostras, correlacao entre ciclos %s" % (
                rpm, r.get('rpm'), f0, P, round(cor,5) if cor else 'n/d'))
        # ---------- B) ATRASO DO MOTOR DE AUDIO (degrau de rpm) ----------
        print("B) DEGRAU 900 -> 5000 rpm: quanto o som demora a acompanhar")
        await pg.evaluate("""()=>{const L=LabInercia; L.reset(); L.neutro();
            clearInterval(window.__fx); window.__fx=setInterval(()=>{L.S.wMot=window.__alvoRpm*2*Math.PI/60;},6);}
            window.__alvoRpm=900;""")
        await pg.wait_for_timeout(1200)
        amostras=await pg.evaluate("""async ()=>{
            const t=[], alvo=[], sim=[];
            window.__alvoRpm=5000;
            const t0=performance.now();
            while(performance.now()-t0 < 2000){
                t.push(+(performance.now()-t0).toFixed(1));
                alvo.push(+(LabInercia.S.wMot*60/(2*Math.PI)).toFixed(0));
                sim.push(MotorLab.estado().rpmSim);
                await new Promise(r=>setTimeout(r,20));
            }
            return {t,alvo,sim};}""")
        t=np.array(amostras['t']); al=np.array(amostras['alvo'],float); si=np.array(amostras['sim'],float)
        # tempo para o som chegar a 63% e 90% do degrau
        ini, fim = 900.0, 5000.0
        def tq(pct):
            lim=ini+(fim-ini)*pct
            idx=np.where(si>=lim)[0]
            return t[idx[0]] if len(idx) else float('nan')
        print("  alvo do conta-giro: %.0f -> %.0f rpm (degrau instantaneo)" % (al[0], fim))
        print("  som:  63%% em %.0f ms | 90%% em %.0f ms | 100%% nunca chega igual" % (tq(0.63), tq(0.90)))
        # atraso por correlacao cruzada entre a curva do alvo e a do som
        melhor=-1e9; melhorD=0
        for d in range(0, 60):
            a=al[:len(al)-d]; s=si[d:]
            a=(a-a.mean()); s=(s-s.mean())
            c=float((a*s).sum()/np.sqrt((a*a).sum()*(s*s).sum()+1e-12))
            if c>melhor: melhor, melhorD = c, d*20
        print("  ATRASO MEDIDO (correlacao cruzada): %d ms | correlacao %.3f" % (melhorD, melhor))
        await pg.evaluate("()=>clearInterval(window.__fx)")
        await b.close()
asyncio.run(main())
