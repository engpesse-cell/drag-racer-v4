import asyncio
from playwright.async_api import async_playwright
JS = """
() => {
  const L = window.__lab; const out = {};
  function corrida(modo) {
    L.reset(); L.P.modo = modo; L.ent.pedal = 1; L.ent.freio = 0; L.ent.embreagem = 0; L.ent.nitro = 0;
    let t100 = null, rpmMin = 1e9, aMax = 0, v03 = null;
    for (let i = 0; i < 4000; i++) {
      L.passo(0.002);
      if (L.S.emTroca <= 0 && L.trocaPedeSubir()) L.sobe();
      rpmMin = Math.min(rpmMin, L.S.wMot*60/(2*Math.PI));
      aMax = Math.max(aMax, L.S.a);
      if (i === 150) v03 = +(L.S.v*3.6).toFixed(1);
      if (L.S.v*3.6 >= 100) { t100 = +(i*0.002).toFixed(2); break; }
    }
    return { t100, rpmMin: Math.round(rpmMin), aMax: +aMax.toFixed(2), kmh03: v03 };
  }
  out.dct = corrida('dct');
  out.manual = corrida('manual');
  return out;
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width":1280,"height":800})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=ab", wait_until="load")
        await pg.wait_for_timeout(4000)
        r = await pg.evaluate(JS)
        print("A/B LARGADA (0-100 km/h)")
        for k,v in r.items(): print(" ", k, v)
        await b.close()
asyncio.run(main())
