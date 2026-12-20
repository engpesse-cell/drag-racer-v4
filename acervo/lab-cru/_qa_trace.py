import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=trace", wait_until="load")
        await pg.wait_for_timeout(2500)
        out = await pg.evaluate("""() => {
          const L = LabInercia, S = L.S, P = L.P;
          P.modo = 'dct';
          L.reset(); L.ent.pedal = 1; L.ent.freio = 0;
          const amostras = [];
          let prox = 0, t100 = null, t200 = null, trocas = [];
          for (let i = 0; i < 120000; i++) {
            wextra: {}
            L.passo(0.002);
            const rpm = S.wMot * 60 / (2*Math.PI);
            if (S.emTroca <= 0 && S.marcha < 7 && L.trocaPedeSubir()) {
              const antes = S.marcha; L.sobe();
              if (S.marcha !== antes) trocas.push({t:+S.t.toFixed(2), de:antes, para:S.marcha, rpm:Math.round(rpm)});
            }
            if (S.t >= prox) {
              amostras.push({t:+S.t.toFixed(2), kmh:+(S.v*3.6).toFixed(1), rpm:Math.round(rpm),
                             m:S.marcha, a:+S.a.toFixed(2), slip:+S.slip.toFixed(2), th:+(S.theta*57.3).toFixed(2)});
              prox += 0.5;
            }
            if (t100 === null && S.v*3.6 >= 100) t100 = +S.t.toFixed(2);
            if (t200 === null && S.v*3.6 >= 200) { t200 = +S.t.toFixed(2); break; }
          }
          return {t100, t200, trocas, amostras, pontoTroca1: L.pontoTroca()};
        }""")
        print("T100", out["t100"], "T200", out["t200"], "pontoTroca(1a)", out["pontoTroca1"])
        print("TROCAS", json.dumps(out["trocas"], ensure_ascii=False))
        for a in out["amostras"]:
            print(json.dumps(a, ensure_ascii=False))
        await b.close()

asyncio.run(main())
