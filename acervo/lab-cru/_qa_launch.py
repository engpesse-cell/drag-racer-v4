import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=launch", wait_until="load")
        await pg.wait_for_timeout(2500)
        out = await pg.evaluate("""() => {
          const L = LabInercia, S = L.S, P = L.P;
          P.modo='dct'; L.reset(); L.ent.pedal=1;
          const log=[]; let prox=0;
          for (let i=0;i<1500;i++){           // 3 s
            L.passo(0.002);
            if (S.t>=prox){ log.push({t:+S.t.toFixed(3), kmh:+(S.v*3.6).toFixed(1),
              slip:+S.slip.toFixed(2), acopla:+(S.acopla||0).toFixed(2), Tc:Math.round(S.Tc),
              Te:Math.round(S.Te), Fx:Math.round(S.Fx), temp:Math.round(S.temp),
              rpm:Math.round(S.wMot*60/(2*Math.PI)), a:+S.a.toFixed(2)});
              prox += 0.1; }
          }
          return log;
        }""")
        for a in out: print(json.dumps(a, ensure_ascii=False))
        await b.close()
asyncio.run(main())
