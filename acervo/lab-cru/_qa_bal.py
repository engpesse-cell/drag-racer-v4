import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=bal", wait_until="load")
        await pg.wait_for_timeout(2500)
        out = await pg.evaluate("""() => {
          const L=LabInercia,S=L.S,P=L.P; P.modo='dct'; L.reset(); L.ent.pedal=1;
          for(let i=0;i<250;i++) L.passo(0.002);      // 0,5 s
          const log=[];
          for(let i=0;i<100;i++){                      // 0,2 s em regime
            const w0=S.w, t0=S.t;
            L.passo(0.002);
            log.push({t:+S.t.toFixed(3), modo:S.raioModo, trav:S.travada, acopla:+(S.acopla||0).toFixed(2),
              Tc:Math.round(S.Tc), Te:Math.round(S.Te), Tlim:Math.round(S.Tlim||0),
              Fx:Math.round(S.Fx), slip:+S.slip.toFixed(3),
              dw:+(((S.w-w0)/0.002)).toFixed(2), rpm:Math.round(S.wMot*60/(2*Math.PI)),
              kmh:+(S.v*3.6).toFixed(1)});
          }
          return log.filter((_,i)=>i%10===0);
        }""")
        for a in out: print(json.dumps(a, ensure_ascii=False))
        await b.close()
asyncio.run(main())
