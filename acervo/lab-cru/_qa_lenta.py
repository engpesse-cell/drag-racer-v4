import asyncio
import json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        nav = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await nav.new_page(viewport={"width": 900, "height": 700})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:170]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']:
                break
            await pg.wait_for_timeout(500)

        r = await pg.evaluate("""()=>{
            const L = window.__lab, TAU = 2*Math.PI;
            const rpm = () => L.S.wMot*60/TAU;
            // ---- MARCHA LENTA em ponto morto, passo fixo de 2 ms (não depende de fps) ----
            L.reset(); L.neutro(); L.ent.pedal = 0;
            for (let i=0;i<1000;i++) L.passo(0.002);        // 2 s para assentar
            const amostras=[];
            for (let i=0;i<4000;i++){ L.passo(0.002); if (i%10===0) amostras.push(rpm()); }  // 8 s
            const m = amostras.reduce((a,b)=>a+b,0)/amostras.length;
            const sd = Math.sqrt(amostras.reduce((a,b)=>a+(b-m)*(b-m),0)/amostras.length);
            const lenta = { media:+m.toFixed(0), min:+Math.min(...amostras).toFixed(0),
                            max:+Math.max(...amostras).toFixed(0), desvio:+sd.toFixed(1),
                            oscilacaoPct:+(100*sd/m).toFixed(2) };
            // ---- ACELERADA LIVRE em ponto morto: 900 -> 9000 rpm ----
            L.reset(); L.neutro(); L.ent.pedal = 0;
            for (let i=0;i<1000;i++) L.passo(0.002);
            const t0 = L.S.t; L.ent.pedal = 1;
            let t9000 = null;
            for (let i=0;i<3000;i++){
                L.passo(0.002);
                if (t9000 === null && rpm() >= 9000) { t9000 = L.S.t - t0; break; }
            }
            // ---- TORQUE na lenta (variacao ciclo a ciclo) ----
            const tes=[];
            for (let i=0;i<2000;i++){ L.passo(0.002); if (i%20===0) tes.push(L.S.Te); }
            const mte = tes.reduce((a,b)=>a+b,0)/tes.length;
            const sdd = Math.sqrt(tes.reduce((a,b)=>a+(b-mte)*(b-mte),0)/tes.length);
            return { lenta, revLivreS: t9000===null?null:+t9000.toFixed(2),
                     torqueLenta:{ media:+mte.toFixed(1), desvio:+sdd.toFixed(1), varPct:+(100*sdd/mte).toFixed(1) } };
        }""")
        print("MARCHA LENTA (ponto morto, 8 s, passo de 2 ms):")
        print("  media %s rpm | min %s | max %s | desvio %s rpm (%s%%)"%(
            r['lenta']['media'], r['lenta']['min'], r['lenta']['max'], r['lenta']['desvio'], r['lenta']['oscilacaoPct']))
        print("ACELERADA LIVRE 900 -> 9000 rpm: %s s" % r['revLivreS'])
        print("TORQUE na lenta: media %s N.m | desvio %s (varia %s%%)"%(
            r['torqueLenta']['media'], r['torqueLenta']['desvio'], r['torqueLenta']['varPct']))
        print("ERROS:", errs[:3])
        await nav.close()

asyncio.run(main())
