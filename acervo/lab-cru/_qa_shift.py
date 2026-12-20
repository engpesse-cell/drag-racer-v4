import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=shift", wait_until="load")
        await pg.wait_for_timeout(2500)
        out = await pg.evaluate("""() => {
          const L=LabInercia,S=L.S,P=L.P; P.modo='dct'; L.reset(); L.ent.pedal=1;
          const log=[]; let prox=4.0;
          for(let i=0;i<4000;i++){
            L.passo(0.002);
            if (S.emTroca<=0 && S.marcha<7 && L.trocaPedeSubir()) L.sobe();
            if (S.t>=prox){ log.push({t:+S.t.toFixed(2), m:S.marcha, rpm:Math.round(S.wMot*60/(2*Math.PI)),
              rNm:Math.round(L.rpmNaMarcha(S.marcha)), pt:Math.round(L.pontoTroca()),
              pedeSubir:L.trocaPedeSubir(), trav:S.travada, acopla:+(S.acopla||0).toFixed(2),
              emTroca:+S.emTroca.toFixed(2), kmh:+(S.v*3.6).toFixed(1), a:+S.a.toFixed(2), slip:+S.slip.toFixed(2)});
              prox+=0.25; }
          }
          return log;
        }""")
        for a in out: print(json.dumps(a, ensure_ascii=False))
        await b.close()
asyncio.run(main())
