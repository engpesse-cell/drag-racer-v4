import asyncio
from playwright.async_api import async_playwright

JS = """
() => {
  const L = window.__lab;
  L.reset();
  L.ent.pedal = 1; L.ent.freio = 0; L.ent.embreagem = 0;
  const am = []; let t100 = null, trocas = [];
  // Réplica exata do medeTudo: passo + sobeNoPonto (é assim que o câmbio troca)
  for (let i = 0; i < 3000; i++) {
    const m0 = L.S.marcha;
    L.passo(0.002);
    if (L.S.emTroca <= 0 && L.trocaPedeSubir()) { L.sobe(); }
    if (L.S.marcha !== m0) trocas.push({ t: +(i*0.002).toFixed(2), de: m0, para: L.S.marcha, kmh: +(L.S.v*3.6).toFixed(1) });
    if (t100 === null && L.S.v * 3.6 >= 100) t100 = +(i*0.002).toFixed(2);
    if (i % 5 === 0) am.push({ t: +(i*0.002).toFixed(3), kmh: +(L.S.v*3.6).toFixed(1),
      rpm: Math.round(L.S.wMot*60/(2*Math.PI)), a: +L.S.a.toFixed(2),
      slip: +(L.S.slip*100).toFixed(1), Te: Math.round(L.S.Te), Tc: Math.round(L.S.Tc||0),
      acopla: +(L.S.acopla||0).toFixed(2), marcha: L.S.marcha, Fx: Math.round(L.S.Fx||0) });
    if (t100 !== null && L.S.v*3.6 > 105) break;
  }
  return { t100, trocas, am };
}
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=largada2", wait_until="load")
        await pg.wait_for_timeout(5000)
        r = await pg.evaluate(JS)
        print("0-100 km/h:", r['t100'], "s")
        print("TROCAS:", r['trocas'])
        print("t     kmh   rpm   a     slip%  Te   Tc   acop  Fx     marcha")
        for x in r['am'][:60]:
            print("%5.2f %5.1f %5d %5.2f %6.1f %4d %4d %5.2f %5d  %d" % (
                x['t'], x['kmh'], x['rpm'], x['a'], x['slip'], x['Te'], x['Tc'], x['acopla'], x['Fx'], x['marcha']))
        print("ERROS:", errs)
        await b.close()
asyncio.run(main())
