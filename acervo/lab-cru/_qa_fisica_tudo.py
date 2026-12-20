import asyncio, json
from playwright.async_api import async_playwright

CHECK = """
() => {
  const L = window.__lab;
  const out = {};
  // 1) medidas oficiais do lab
  try { L.medeTudo(); out.medidas = L.resultados(); } catch (e) { out.medidas = 'ERRO ' + e; }
  // 2) lenta em neutro: 8 s
  try {
    L.reset(); L.neutro(); L.ent.pedal = 0;
    let mn = 1e9, mx = -1e9, s = 0, s2 = 0, n = 0;
    for (let i = 0; i < 4000; i++) {
      L.passo(0.002);
      if (i > 500) { const r = L.S.wMot * 60 / (2 * Math.PI); mn = Math.min(mn, r); mx = Math.max(mx, r); s += r; s2 += r * r; n++; }
    }
    const m = s / n;
    out.lenta = { media: +m.toFixed(1), min: +mn.toFixed(1), max: +mx.toFixed(1), sd: +Math.sqrt(s2 / n - m * m).toFixed(2) };
  } catch (e) { out.lenta = 'ERRO ' + e; }
  // 3) acelerada livre (neutro, pedal 100%)
  try {
    L.reset(); L.neutro(); L.ent.pedal = 1;
    let t = null;
    for (let i = 0; i < 3000; i++) { L.passo(0.002); if (t === null && L.S.wMot * 60 / (2 * Math.PI) >= 9000) { t = +(i * 0.002).toFixed(2); break; } }
    out.livre = { s9000: t };
  } catch (e) { out.livre = 'ERRO ' + e; }
  // 4) burnout: 1a, pedal 100, freio 100, 3 s
  try {
    L.reset(); L.sobe(); L.S.marcha = 1; L.ent.pedal = 1; L.ent.freio = 1;
    for (let i = 0; i < 1500; i++) L.passo(0.002);
    out.burnout = { kmh: +(L.S.v * 3.6).toFixed(1), rpm: Math.round(L.S.wMot * 60 / (2 * Math.PI)), slip: +L.S.slip.toFixed(2), temp: Math.round(L.S.temp) };
  } catch (e) { out.burnout = 'ERRO ' + e; }
  // 5) largada com TC DESLIGADO (borrachão honesto)
  try {
    L.reset(); L.sobe(); L.S.marcha = 1; L.ent.pedal = 1; L.ent.freio = 0;
    const tcAntes = L.P.tc; L.P.tc = false;
    let t100 = null;
    for (let i = 0; i < 5000; i++) { L.passo(0.002); if (t100 === null && L.S.v * 3.6 >= 100) { t100 = +(i * 0.002).toFixed(2); break; } }
    out.largadaSemTC = { s100: t100, slip: +L.S.slip.toFixed(2), temp: Math.round(L.S.temp) };
    L.P.tc = tcAntes;
  } catch (e) { out.largadaSemTC = 'ERRO ' + e; }
  // 6) balanço de energia
  try { L.reset(); L.sobe(); L.S.marcha = 1; L.ent.pedal = 1;
    for (let i = 0; i < 2000; i++) L.passo(0.002);
    out.energia = L.energia();
  } catch (e) { out.energia = 'ERRO ' + e; }
  return out;
}
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=fisica", wait_until="load")
        await pg.wait_for_timeout(5000)
        r = await pg.evaluate(CHECK)
        print(json.dumps(r, indent=1, ensure_ascii=False))
        print("ERROS:", errs)
        await b.close()
asyncio.run(main())
