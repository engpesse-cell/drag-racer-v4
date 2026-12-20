import asyncio, json
from playwright.async_api import async_playwright

JS = """
() => {
  const L = window.__lab || window.LabInercia;
  L.reset();
  // ENGAJA 1a MARCHA e deixa o câmbio trocar sozinho (L.medir(1) chama cambioAuto).
  // NÃO chamar L.neutro(): ele trava as trocas e o carro morre no corte em 1ª (~76 km/h).
  L.sobe(); L.S.marcha = 1;
  L.ent.pedal = 1; L.ent.freio = 0; L.ent.embreagem = 0;
  const am = [];
  // usa L.medir(1) para o CÂMBIOS TROCAR (passo preso em 1ª ia até o corte e inflava o 60-80)
  for (let i = 0; i < 2500; i++) {
    L.medir(1, 0.002);
    if (i % 5 === 0) {
      am.push({ t: +(i*0.002).toFixed(3), kmh: +(L.S.v*3.6).toFixed(1),
        rpm: Math.round(L.S.wMot*60/(2*Math.PI)), a: +L.S.a.toFixed(2),
        slip: +(L.S.slip*100).toFixed(1), Te: Math.round(L.S.Te), Tlim: Math.round(L.S.Tlim||0),
        acopla: +(L.S.acopla||0).toFixed(2), marcha: L.S.marcha,
        FzT: Math.round(L.S.FzTras||0), Fx: Math.round(L.S.Fx||0), temp: Math.round(L.S.temp) });
    }
  }
  return am;
}
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=largada", wait_until="load")
        await pg.wait_for_timeout(5000)
        am = await pg.evaluate(JS)
        # 0-100
        t100 = next((x for x in am if x['kmh'] >= 100), None)
        print("0-100 km/h:", (t100['t'] if t100 else None), "s | marcha", t100['marcha'] if t100 else '-')
        print("t     kmh   rpm   a     slip%  Te   Tlim  acop  FzT    Fx    marcha")
        for x in am[:40]:
            print("%5.2f %5.1f %5d %5.2f %6.1f %4d %5d %5.2f %5d %5d  %d" % (
                x['t'], x['kmh'], x['rpm'], x['a'], x['slip'], x['Te'], x['Tlim'], x['acopla'], x['FzT'], x['Fx'], x['marcha']))
        # média de aceleração por faixa de velocidade
        print("\nFAIXAS (m/s² médio):")
        faixas = [(0,20),(20,40),(40,60),(60,80),(80,100),(100,140)]
        for a0,a1 in faixas:
            xs = [x['a'] for x in am if a0 <= x['kmh'] < a1]
            if xs: print("  %3d-%3d km/h: %.2f m/s² (%d amostras)" % (a0,a1,sum(xs)/len(xs),len(xs)))
        print("ERROS:", errs)
        await b.close()
asyncio.run(main())
