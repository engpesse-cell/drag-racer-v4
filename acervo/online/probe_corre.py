import asyncio, json, sys
from playwright.async_api import async_playwright

def url(carro, pista="rota66"):
    return f"https://bancada.listerfy.com.br/antigo.html?carro={carro}&pista={pista}&auto=1"

async def corre(pg, carro):
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)[:160]))
    await pg.goto(url(carro), wait_until="domcontentloaded", timeout=45000)
    # 1) espera o carro montar
    montou = False
    for _ in range(70):
        try:
            if await pg.evaluate("() => !!(window.__jogo && window.__jogo.estado().carro)"):
                montou = True; break
        except Exception: pass
        await pg.wait_for_timeout(400)
    if not montou:
        return {"carro": carro, "erro": "carro nao montou", "jsErros": erros[:3]}
    # 2) espera o VERDE (nao acelera no vermelho: isso e' foul, nao bug)
    verde, fase = False, None
    for _ in range(60):
        s = await pg.evaluate("() => { const s=window.__jogo.estado(); return {e:s.estado, f:s.arvore&&s.arvore.fase, foul:s.foul}; }")
        fase = s.get("f")
        if s.get("e") == "corrida": verde = True; break
        if s.get("e") == "fim": break
        await pg.wait_for_timeout(300)
    if not verde:
        return {"carro": carro, "erro": "verde nao veio", "fase": fase, "jsErros": erros[:3]}
    # 3) acelera no verde e mede
    await pg.click("body", position={"x": 500, "y": 300})
    await pg.keyboard.down(" ")
    amostras, t100 = [], None
    for i in range(14):
        await pg.wait_for_timeout(500)
        s = await pg.evaluate("() => { const s=window.__jogo.estado(); return {x:s.carro.x, v:s.carro.v, rpm:s.carro.rpm, m:s.carro.marcha, p:s.carro.patinando, slip:s.carro.slip, e:s.estado, t:s.tempo, gas:s.entradas.gas}; }")
        amostras.append(s)
        if t100 is None and s["v"] * 3.6 >= 100: t100 = s["t"]
    await pg.keyboard.up(" ")
    fin = await pg.evaluate("() => { const s=window.__jogo.estado(); return {e:s.estado, x:s.carro.x, v:s.carro.v, t:s.tempo, r:s.resultado}; }")
    return {"carro": carro, "verde": verde, "t100": t100,
            "kmh_final": round(amostras[-1]["v"] * 3.6, 1), "x_final": round(amostras[-1]["x"], 1),
            "marchas_usadas": sorted(set(a["m"] for a in amostras)), "rpm_max": max(a["rpm"] for a in amostras),
            "estado_fim": fin, "jsErros": erros[:3],
            "curva": [(round(a["t"],2), round(a["v"]*3.6), a["m"], a["rpm"]) for a in amostras[::3]]}

async def main():
    carros = sys.argv[1].split(",") if len(sys.argv) > 1 else ["ferrari", "busa"]
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--disable-dev-shm-usage"])
        ctx = await br.new_context(viewport={"width": 1000, "height": 600})
        out = []
        for c in carros:
            pg = await ctx.new_page()
            r = await corre(pg, c)
            print(json.dumps(r, ensure_ascii=False))
            out.append(r)
            await pg.close()
        await br.close()
    json.dump(out, open("/root/bancada-online/qa/corre_%s.json" % "_".join(carros), "w"), indent=1)

asyncio.run(main())
