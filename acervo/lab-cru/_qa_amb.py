import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width":1440,"height":900})
        erros=[]
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        pg.on("console", lambda m: erros.append("CONSOLE "+m.text[:150]) if m.type=="error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=amb", wait_until="load")
        await pg.wait_for_timeout(4000)
        base = await pg.evaluate("""() => {
          function roda(){ const L=LabInercia,S=L.S,P=L.P; P.modo='dct'; L.reset(); L.ent.pedal=1; L.ent.freio=0;
            for(let i=0;i<400000;i++){ L.passo(0.002);
              if (S.emTroca<=0 && S.marcha<7 && L.trocaPedeSubir()) L.sobe();
              if (S.v*3.6>=200) return +S.t.toFixed(2); } return null; }
          const out = {};
          out.referencia_0a200 = roda();
          const P = LabInercia.P;
          P.ventoKmh = 30; P.ventoDir = 180; out.cauda30_0a200 = roda(); P.ventoKmh = 0; P.ventoDir = 0;
          P.altitudeM = 1000; out.altitude1000_0a200 = roda(); P.altitudeM = 0;
          P.tempC = 40; out.ar40C_0a200 = roda(); P.tempC = 25;
          P.mu = 0.75; out.molhado_0a200 = roda(); P.mu = 1.25;
          P.rampaPct = 6; out.subida6pct_0a200 = roda(); P.rampaPct = 0;
          out.rho = +LabInercia.S.rho.toFixed(3);
          return out;
        }""")
        print("AMBIENTE", json.dumps(base, ensure_ascii=False, indent=1))
        # Q na 1ª = neutro e launch control
        ctl = await pg.evaluate("""() => {
          const L=LabInercia,S=L.S,ent=L.ent;
          L.reset(); L.ent.pedal=0;
          const m1 = S.marcha; L.desce(); const m2 = S.marcha;
          // launch control: SHIFT abre a embreagem
          ent.embreagem = 1; L.passo(0.002); const acopShift = +(S.acopla||0).toFixed(2);
          ent.embreagem = 0; for(let i=0;i<250;i++) L.passo(0.002); const acopSolto = +(S.acopla||0).toFixed(2);
          return {marcha_antes:m1, marcha_depois_Q:m2, acopla_com_shift:acopShift, acopla_solto:acopSolto};
        }""")
        print("CONTROLES", json.dumps(ctl, ensure_ascii=False))
        await pg.click("#bt-som"); await pg.wait_for_timeout(7000)
        print("SOM", json.dumps(await pg.evaluate("() => ({modo: MotorLab.estado().modo, blocos: MotorLab.estado().blocos, falhou: MotorLab.estado().falhou})"), ensure_ascii=False))
        # print com a pista em subida
        await pg.evaluate("() => { LabInercia.P.rampaPct = 6; }")
        await pg.click("#bt-reset"); await pg.wait_for_timeout(200)
        await pg.keyboard.down("Space"); await pg.wait_for_timeout(2200)
        await pg.screenshot(path="/root/lab-cru/_print_amb.png")
        await pg.keyboard.up("Space")
        print("ERROS", erros[:6])
        await b.close()
asyncio.run(main())
