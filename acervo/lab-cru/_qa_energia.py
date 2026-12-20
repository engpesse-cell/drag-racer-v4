import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=energia", wait_until="load")
        await pg.wait_for_timeout(3000)

        out = await pg.evaluate("""() => {
          const L = LabInercia, P = L.P, S = L.S, ent = L.ent;
          const r = {};

          // ---------- A) BALANÇO DE ENERGIA numa largada inteira (0-100)
          function corrida(dt, ateKmh) {
            L.reset(); P.modo = 'dct'; ent.pedal = 1;
            for (let i = 0; i < 500000; i++) {
              L.passo(dt);
              if (S.emTroca <= 0 && S.marcha < 7 && L.trocaPedeSubir()) L.sobe();
              if (S.v * 3.6 >= ateKmh) break;
            }
            return { t: +S.t.toFixed(3), kmh: +(S.v*3.6).toFixed(1), ...window.__lab.energia() };
          }
          r.balanco_0a100_dt2 = corrida(0.002, 100);
          r.balanco_0a200_dt2 = corrida(0.002, 200);

          // ---------- B) CONVERGÊNCIA: mesmo cenário em 4 passos diferentes
          const conv = [];
          for (const dt of [0.004, 0.002, 0.001, 0.0005]) {
            const c = corrida(dt, 100);
            conv.push({ dt_ms: dt*1000, t100: c.t, residuo_rel: c.relativo });
          }
          r.convergencia = conv;

          // ---------- C) SÓ A EMBREAGEM: motor a 4.000 rpm, roda parada, sem pedal, sem freio
          //    A energia TOTAL não pode AUMENTAR (embreagem só pode dissipar).
          L.reset(); P.modo = 'dct'; P.tc = false;
          S.wMot = 4000 * 2*Math.PI/60; S.w = 0; S.v = 0; S.marcha = 1; S.KE0 = null;
          ent.pedal = 0; ent.freio = 0;
          const e0 = (function(){ const m=P.massa;
             return 0.5*m*S.v*S.v + 0.5*2.2*S.w*S.w + 0.5*0.22*S.wMot*S.wMot; })();
          let maiorSalto = 0, eAnt = e0;
          for (let i = 0; i < 500; i++) {
            L.passo(0.002);
            const m=P.massa;
            const e = 0.5*m*S.v*S.v + 0.5*2.2*S.w*S.w + 0.5*0.22*S.wMot*S.wMot;
            if (e - eAnt > maiorSalto) maiorSalto = e - eAnt;
            eAnt = e;
          }
          const e1 = (function(){ const m=P.massa;
             return 0.5*m*S.v*S.v + 0.5*2.2*S.w*S.w + 0.5*0.22*S.wMot*S.wMot; })();
          r.embreagem_isolada = { KE_inicial: +e0.toFixed(1), KE_final: +e1.toFixed(1),
                                  dissipada: +S.EdisEmb.toFixed(1),
                                  criou_energia: (e1 - e0) > 1,
                                  maior_salto_1passo: +maiorSalto.toFixed(1),
                                  rpm_motor: Math.round(S.wMot*60/(2*Math.PI)),
                                  rpm_roda_equiv: Math.round(S.w*14.96*60/(2*Math.PI)) };

          // ---------- D) TROCA: salto de energia no instante do upshift
          L.reset(); P.modo = 'dct'; ent.pedal = 1;
          for (let i = 0; i < 500000; i++) {
            L.passo(0.002);
            if (S.emTroca <= 0 && S.marcha < 7 && L.trocaPedeSubir()) {
              const m=P.massa;
              const antes = 0.5*m*S.v*S.v + 0.5*2.2*S.w*S.w + 0.5*0.22*S.wMot*S.wMot;
              L.sobe();
              L.passo(0.002);
              const depois = 0.5*m*S.v*S.v + 0.5*2.2*S.w*S.w + 0.5*0.22*S.wMot*S.wMot;
              r.salto_na_troca = { marcha: S.marcha, dKE_1passo: +(depois-antes).toFixed(1),
                                   rpm_motor: Math.round(S.wMot*60/(2*Math.PI)) };
              break;
            }
          }
          // ---------- E) roda livre (pé fora, neutro): a desaceleração é só arrasto+rolamento?
          L.reset(); P.modo='dct'; ent.pedal = 1;
          for (let i=0;i<500000;i++){ L.passo(0.002); if (S.v*3.6>=140) break; }
          L.neutro(); ent.pedal = 0;
          const v0 = S.v, t0 = S.t;
          for (let i=0;i<30000;i++){ L.passo(0.002); if (S.v < v0 - 10) break; }
          r.roda_livre = { de_kmh: +(v0*3.6).toFixed(1), para_kmh: +(S.v*3.6).toFixed(1),
                           em_s: +(S.t-t0).toFixed(2),
                           desacel_ms2: +((v0-S.v)/(S.t-t0)).toFixed(2) };
          L.reset();
          return r;
        }""")
        print(json.dumps(out, ensure_ascii=False, indent=1))
        print("ERROS", erros[:5])
        await b.close()

asyncio.run(main())
