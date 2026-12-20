import asyncio
from playwright.async_api import async_playwright
JS = """
async (o) => {
  const fn = o[0], args = o[1];
  await Bake.call(fn, args);
  await Bake.call('es_set_throttle', [1.0]);
  // render indireto via uma célula curta só para avançar o tempo não serve (zera estado);
  // usa pull com a própria função: aqui só medimos rpm depois de N blocos via puxada curta
  const d = await Bake.pull({thr: 1.0, inercia: 2000, seg: 1.0, freio: 0});
  return d.amostras.map(a => a.rpm);
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        await pg.evaluate("() => Bake.sobe('ferrari')")
        testes = [("es_set_anchor",[3000]), ("es_set_anchor",[1]), ("es_set_clamp",[3000]),
                  ("es_set_clamp",[1]), ("es_set_clutch",[0.5]), ("es_set_gear",[3]),
                  ("es_set_roller",[1]), ("es_roller_soft",[1]), ("es_set_dyno",[1,3000]),
                  ("es_dyno_soft",[1])]
        for fn, args in testes:
            r = await pg.evaluate(JS, [fn, args])
            print("%-16s %-10s -> rpm: %s" % (fn, args, " ".join("%.0f"%x for x in r)))
        await b.close()
asyncio.run(main())
