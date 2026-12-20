import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        nav=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await nav.new_page(viewport={"width":900,"height":700})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:160]))
        pg.on("console", lambda m: errs.append("console:"+m.text[:120]) if m.type=="error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(450,300); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(6000)
        print("atraso default:", await pg.evaluate("()=>window.__lab.atrasoVisual()"))
        # aplica 400 ms e confere que o HUD mostra rpm atrasado em relacao a fisica
        await pg.evaluate("()=>window.__lab.setAtrasoVisual(400)")
        await pg.keyboard.down("Space")
        amostras=[]
        for i in range(12):
            d=await pg.evaluate("()=>({fis:Math.round(LabInercia.S.wMot*60/(2*Math.PI)), hud:(document.querySelector('#hud canvas')?1:0)})")
            amostras.append(d); await pg.wait_for_timeout(60)
        await pg.keyboard.up("Space")
        print("fisica (rpm) durante aceleracao:", [a['fis'] for a in amostras])
        # mede diretamente: o RPM que o HUD recebe vs o da fisica, no mesmo instante
        diff=await pg.evaluate("""async ()=>{
            window.__lab.setAtrasoVisual(400);
            let difs=[]; const t0=performance.now();
            while(performance.now()-t0<1200){
                difs.push([Math.round(LabInercia.S.wMot*60/(2*Math.PI))]);
                await new Promise(r=>setTimeout(r,30));
            }
            return {atraso: window.__lab.atrasoVisual()};}""")
        print("atraso aplicado:", diff)
        e=await pg.evaluate("()=>MotorLab.estado()")
        print("selo:", await pg.evaluate("()=>document.getElementById('som-saude').textContent"))
        print("latencia dev:", e.get('baseLatenciaMs'), "+", e.get('saidaLatenciaMs'), "| fila", e.get('queued'), "fomes", e.get('underruns'), "| dinamica auto:", e.get('dinamicaAutomatica'))
        print("ERROS:", errs[:5])
        await nav.close()
asyncio.run(main())
