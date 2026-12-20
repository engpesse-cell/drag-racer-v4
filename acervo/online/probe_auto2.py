import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=busa&pista=litoral&auto=1"

async def main():
    logs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        pg.on("console", lambda m: logs.append(m.text[:220]))
        pg.on("pageerror", lambda e: logs.append("ERR " + str(e)[:220]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        for i in range(6):
            await pg.wait_for_timeout(5000)
            st = await pg.evaluate("() => { const j=window.__jogo; if(!j) return null; const e=j.estado(); return {estado:e.estado, carro:(e.carro&&e.carro.id)||null, som:{pronto:e.som.pronto, rodando:e.som.rodando, preMs:e.som.preMs, nivel:e.som.nivel, ctx:e.som.ctx}}; }")
            print(i*5+5, "s", json.dumps(st))
            if st and st.get("estado") in ("corrida", "resultado"):
                break
        # acelera e mede empinada
        await pg.evaluate("() => window.__jogo && __jogo.gas(true)")
        await pg.wait_for_timeout(4000)
        d = await pg.evaluate("() => { const j=window.__jogo; const e=j.estado(); return {estado:e.estado, carro:e.carro, direcao:window.__direcao, batida:window.__batida||0}; }")
        print("CORRENDO", json.dumps({k: d[k] for k in ("estado","direcao","batida")}))
        if d.get("carro"):
            c = d["carro"]
            print("FISICA", json.dumps({k: c.get(k) for k in ("id","v","rpm","marcha","patinando","empina","slip","x")}))
        for l in logs:
            if any(k in l for k in ["cenario", "fluxo", "ERR", "jogo]"]):
                print(" ", l)
        await b.close()

asyncio.run(main())
