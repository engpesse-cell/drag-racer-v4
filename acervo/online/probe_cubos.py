import asyncio, json, sys, os
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=ferrari&pista=rota66&auto=1"
OUT = "/root/bancada-online/qa"

async def main():
    os.makedirs(OUT, exist_ok=True)
    logs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        pg.on("console", lambda m: logs.append(m.text))
        pg.on("pageerror", lambda e: logs.append("PAGEERROR " + str(e)))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=120000)
        try:
            await pg.wait_for_function("window.__rodasGabarito && window.__rodasGabarito.montadas", timeout=240000)
        except Exception as e:
            print("TIMEOUT gabarito", e)
        await pg.wait_for_timeout(6000)
        dados = await pg.evaluate("""() => {
            const r = {};
            r.gabarito = window.__rodasGabarito || null;
            r.pivo = window.__rodasGabPivo || null;
            r.rodasPivo = window.__rodasPivo || null;
            r.trace = window.__carroTrace || null;
            const g = (window.Pista && window.Pista.grupo) || null;
            if (g) {
              const T = window.THREE;
              const caixa = new T.Box3().setFromObject(g);
              r.carroCaixa = {min: caixa.min.toArray().map(v=>+v.toFixed(3)), max: caixa.max.toArray().map(v=>+v.toFixed(3))};
              const rodas = [];
              g.traverse(n => {
                if (n.userData && n.userData.rodaGabarito) {
                  const b2 = new T.Box3().setFromObject(n);
                  const c2 = b2.getCenter(new T.Vector3());
                  const s2 = b2.getSize(new T.Vector3());
                  rodas.push({nome:n.name, centro:c2.toArray().map(v=>+v.toFixed(3)), tam:s2.toArray().map(v=>+v.toFixed(3))});
                }
              });
              r.rodasGabarito = rodas;
            }
            return r;
        }""")
        print(json.dumps(dados, indent=1))
        for i, t in enumerate([0, 3000, 3000]):
            if t: await pg.wait_for_timeout(t)
            await pg.screenshot(path=f"{OUT}/cubos_{i}.png", timeout=180000)
        print("--- CONSOLE (RODAS/susp/erro) ---")
        for l in logs:
            if any(k in l for k in ("RODAS", "susp", "PAGEERROR", "erro", "Erro")):
                print(l)
        await b.close()

asyncio.run(main())
