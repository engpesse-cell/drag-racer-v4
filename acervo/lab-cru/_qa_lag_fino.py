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
        for rodada in range(2):
            await pg.evaluate("()=>{LabInercia.reset(); LabInercia.neutro();}")
            await pg.wait_for_timeout(1500)
            amostras=await pg.evaluate("""async ()=>{
                const out=[]; const t0=performance.now();
                window.__acel=true;
                const ev=new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true});
                document.dispatchEvent(ev); window.dispatchEvent(ev);
                while(performance.now()-t0 < 1400){
                    out.push([+(performance.now()-t0).toFixed(0),
                              LabInercia.S? +LabInercia.S.rpmAlvo.toFixed(0):-1,
                              MotorLab.estado().rpmSim]);
                    await new Promise(r=>setTimeout(r,0));
                }
                const ev2=new KeyboardEvent('keyup',{code:'Space',key:' ',bubbles:true});
                document.dispatchEvent(ev2); window.dispatchEvent(ev2);
                return out;}""")
            a=np.array(amostras,float)
            t,al,si=a[:,0],a[:,1],a[:,2]
            print("rodada %d: %d amostras em %.0f ms (resolucao %.0f ms)" % (rodada+1,len(t),t[-1],np.mean(np.diff(t))))
            # maior diferenca e o instante dela
            d=al-si; i=int(np.argmax(np.abs(d)))
            print("  pior instante: t=%d ms alvo %.0f som %.0f -> diferenca %.0f rpm" % (t[i],al[i],si[i],d[i]))
            # alvo sobe? quanto tempo o som demora a passar de 3000 rpm depois que o alvo passa
            ia=np.where(al>3000)[0]; is3=np.where(si>3000)[0]
            if len(ia) and len(is3): print("  alvo passa 3000 rpm em %.0f ms | som passa 3000 rpm em %.0f ms -> atraso %.0f ms" % (t[ia[0]], t[is3[0]], t[is3[0]]-t[ia[0]]))
            ia=np.where(al>6000)[0]; is6=np.where(si>6000)[0]
            if len(ia) and len(is6): print("  alvo passa 6000 rpm em %.0f ms | som passa 6000 rpm em %.0f ms -> atraso %.0f ms" % (t[ia[0]], t[is6[0]], t[is6[0]]-t[ia[0]]))
        await nav.close()
asyncio.run(main())
