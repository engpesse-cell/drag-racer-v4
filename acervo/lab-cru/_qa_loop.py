import asyncio, numpy as np, json
from playwright.async_api import async_playwright
def ciclo(x, fs=44100):
    # acha o periodo dominante e mede o quanto o ciclo se repete igual
    n=min(65536,len(x)); X=np.abs(np.fft.rfft(x[:n]*np.hanning(n))); f=np.fft.rfftfreq(n,1/fs)
    m=(f>30)&(f<400); f0=f[m][np.argmax(X[m]**2)]
    P=int(round(fs/f0))
    if P<32 or P>4096: return f0, P, None, None
    ciclos=[x[i*P:(i+1)*P] for i in range(1, min(12, len(x)//P))]
    ciclos=[c for c in ciclos if len(c)==P]
    if len(ciclos)<3: return f0, P, None, None
    cors=[]
    base=ciclos[0]
    for c in ciclos[1:]:
        a=base-base.mean(); b=c-c.mean()
        cors.append(float((a*b).sum()/np.sqrt((a*a).sum()*(b*b).sum())))
    return f0, P, float(np.mean(cors)), float(np.min(cors))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":900,"height":700})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        for rpm in (900, 1800, 3000):
            await pg.evaluate("""(rpm)=>{const L=LabInercia; L.reset(); L.neutro();
                clearInterval(window.__fx); window.__fx=setInterval(()=>{L.S.wMot=rpm*2*Math.PI/60;},6);}""", rpm)
            await pg.wait_for_timeout(1600)
            r=await pg.evaluate("()=>MotorLab.pcmCru(40)")
            x=np.array(r.get('dados') or [],dtype=float)
            if len(x)<8192: print(rpm,"vazio"); continue
            f0,P,cor,corMin=ciclo(x)
            print("rpm alvo %4d (sim %s): fundamental %.1f Hz periodo %s amostras | correlacao entre ciclos %.5f (min %.5f) | rms %.4f" % (
                rpm, r.get('rpm'), f0, P, cor if cor is not None else -1, corMin if corMin is not None else -1, float(np.sqrt((x**2).mean()))))
        # repete no MESMO rpm para ver se o sinal e identico entre capturas (loop gravado)
        r1=await pg.evaluate("()=>MotorLab.pcmCru(20)"); r2=await pg.evaluate("()=>MotorLab.pcmCru(20)")
        a=np.array(r1['dados'][:16384],dtype=float); b2=np.array(r2['dados'][:16384],dtype=float)
        aa=a-a.mean(); bb=b2-b2.mean()
        print("captura 1 x captura 2 (mesmo rpm): correlacao %.5f" % float((aa*bb).sum()/np.sqrt((aa*aa).sum()*(bb*bb).sum())))
        await pg.evaluate("()=>clearInterval(window.__fx)")
        await b.close()
asyncio.run(main())
