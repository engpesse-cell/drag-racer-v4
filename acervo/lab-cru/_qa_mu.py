import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=mu", wait_until="load")
        await pg.wait_for_timeout(3000)
        print(json.dumps(await pg.evaluate("""() => {
          const L=LabInercia,S=L.S,P=L.P,ent=L.ent;
          function mede(kmh){ L.reset(); P.modo='dct'; ent.pedal=1;
            for(let i=0;i<400000;i++){ L.passo(0.002);
              if (S.emTroca<=0 && S.marcha<7 && L.trocaPedeSubir()) L.sobe();
              if (S.v*3.6>=kmh) return +S.t.toFixed(2); }
            return null; }
          function s60pes(){ L.reset(); ent.pedal=1;
            for(let i=0;i<400000;i++){ L.passo(0.002);
              if (S.emTroca<=0 && S.marcha<7 && L.trocaPedeSubir()) L.sobe();
              if (S.x>=18.29) return +S.t.toFixed(2); } return null; }
          function tSlip(){ L.reset(); ent.pedal=1; let s=0;
            for(let i=0;i<3000;i++){ L.passo(0.002);
              if (S.emTroca<=0 && S.marcha<7 && L.trocaPedeSubir()) L.sobe();
              if (!S.travada && S.marcha>0) s+=0.002; if (S.v*3.6>=100) break; }
            return +s.toFixed(2); }
          const out = {mu_original:P.mu};
          const tab=[];
          for (const mu of [1.15, 1.25, 1.45, 1.55, 1.65]) {
            P.mu = mu;
            tab.push({mu, t100:mede(100), t200:mede(200), s60pes:s60pes(), slip_s:tSlip()});
          }
          out.mu = tab;
          P.mu = out.mu_original;
          L.reset();
          return out;
        }"""), ensure_ascii=False, indent=1))
        await b.close()
asyncio.run(main())
