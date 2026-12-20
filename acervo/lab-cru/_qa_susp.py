import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width":1440,"height":900})
        erros=[]
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        pg.on("console", lambda m: erros.append("CONSOLE "+m.text[:150]) if m.type=="error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=susp", wait_until="load")
        await pg.wait_for_timeout(4000)
        r = await pg.evaluate("""() => {
          const L=LabInercia, S=L.S, P=L.P, ent=L.ent, SUS=L.SUS;
          const out = {};
          // 1) valores de referência continuam iguais? (não quebrar o que estava medido)
          function largada(kmh){ L.reset(); P.modo='dct'; ent.pedal=1;
            for(let i=0;i<400000;i++){ L.passo(0.002);
              if (S.emTroca<=0 && S.marcha<7 && L.trocaPedeSubir()) L.sobe();
              if (S.v*3.6>=kmh) return +S.t.toFixed(2); } return null; }
          out.t100 = largada(100); out.t200 = largada(200);
          // 2) arfagem do corpo acelerando e freando (sinal e ordem de grandeza)
          L.reset(); ent.pedal=1;
          for(let i=0;i<1500;i++) L.passo(0.002);
          out.acelerando = {phi_deg:+ (S.phi*57.3).toFixed(2), zs_mm:+(SUS.zs*1000).toFixed(1),
                            cursoF_mm:+(SUS.cursoF*1000).toFixed(1), cursoR_mm:+(SUS.cursoR*1000).toFixed(1)};
          ent.pedal=0; ent.freio=1;
          for(let i=0;i<800;i++) L.passo(0.002);
          out.freando = {phi_deg:+ (S.phi*57.3).toFixed(2), cursoF_mm:+(SUS.cursoF*1000).toFixed(1),
                         cursoR_mm:+(SUS.cursoR*1000).toFixed(1)};
          // 3) buraco: perda de contato?
          L.reset(); ent.pedal=1; ent.freio=0;
          for(let i=0;i<3000;i++) L.passo(0.002);       // pega 70 km/h
          L.buraco();
          let picoCurso=0, perdeuContato=0, picoCarga=0;
          for(let i=0;i<6000;i++){ L.passo(0.002);
            picoCurso = Math.max(picoCurso, Math.abs(SUS.cursoR));
            picoCarga = Math.max(picoCarga, SUS.Ftr);
            if (!SUS.contR || !SUS.contF) perdeuContato++; }
          out.buraco = {kmh:+(S.v*3.6).toFixed(0), pico_curso_mm:+(picoCurso*1000).toFixed(1),
                        pico_carga_kN:+(picoCarga/1000).toFixed(1), quadros_sem_contato:perdeuContato};
          // 4) raio-x liga/desliga
          const rx = L.raioX(true); const rx2 = L.raioX(false);
          out.raiox = {ligou: rx, desligou: !rx2};
          L.reset();
          return out;
        }""")
        print(json.dumps(r, ensure_ascii=False, indent=1))
        # print com buraco e raio-x
        await pg.evaluate("() => { LabInercia.raioX(true); }")
        await pg.keyboard.down("Space"); await pg.wait_for_timeout(2500)
        await pg.evaluate("() => { LabInercia.buraco(); }")
        await pg.wait_for_timeout(600)
        await pg.screenshot(path="/root/lab-cru/_print_xray.png")
        await pg.keyboard.up("Space")
        print("ERROS", erros[:5])
        await b.close()
asyncio.run(main())
