import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = "https://bancada.listerfy.com.br/antigo.html"

async def um(pg, carro, leve=True):
    u = f"{BASE}?carro={carro}&pista=rota66&auto=1" + ("&leve=1" if leve else "")
    r = {"carro": carro, "url": u}
    try:
        await pg.goto(u, wait_until="domcontentloaded", timeout=90000)
    except Exception as e:
        r["erro_goto"] = str(e)[:200]; return r
    # espera carro montado
    for _ in range(60):
        st = await pg.evaluate("()=>{var j=window.__jogo; if(!j||!j.estado)return null; var s=j.estado(); return {carro:s.carro, arvore:s.arvore, fps:s.fps};}")
        if st and st.get("carro"): break
        await asyncio.sleep(0.5)
    r["montou"] = bool(st and st.get("carro"))
    r["fps"] = (st or {}).get("fps")
    # espera verde (max 25s)
    t0 = await pg.evaluate("()=>performance.now()")
    verde = None
    for _ in range(100):
        f = await pg.evaluate("()=>{var s=window.__jogo.estado(); return s.arvore&&s.arvore.fase;}")
        if f == "verde":
            verde = (await pg.evaluate("()=>performance.now()")) - t0; break
        await asyncio.sleep(0.25)
    r["seg_ate_verde"] = round(verde/1000, 2) if verde else None
    r["fase"] = f
    # acelera 6 s
    await pg.keyboard.down("Space")
    amostras = []
    for i in range(12):
        await asyncio.sleep(0.5)
        a = await pg.evaluate("()=>{var s=window.__jogo.estado(); var c=s.carro||{}; var f=s.fisica||{}; return {t:+(s.t||0).toFixed(2), v:+(c.v||0).toFixed(2), kmh:+((c.v||0)*3.6).toFixed(1), x:+(c.x||0).toFixed(1), rpm:Math.round(c.rpm||0), marcha:c.marcha, slip:f.slip, pat:f.patinando, empina:f.empina};}")
        amostras.append(a)
    await pg.keyboard.up("Space")
    r["amostras"] = amostras
    v100 = next((a["t"] for a in amostras if a["kmh"] >= 100), None)
    r["t_100kmh"] = v100
    r["v_final"] = amostras[-1]["kmh"]
    r["dist"] = amostras[-1]["x"]
    r["fps_fim"] = await pg.evaluate("()=>window.__jogo.estado().fps")
    return r

async def main():
    carros = sys.argv[1].split(",") if len(sys.argv) > 1 else ["ferrari", "busa"]
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--use-gl=swiftshader", "--no-sandbox"])
        pg = await br.new_page(viewport={"width": 1280, "height": 720})
        out = []
        for c in carros:
            r = await um(pg, c)
            out.append(r)
            print(json.dumps(r, ensure_ascii=False)[:700])
            await pg.goto("about:blank")
        json.dump(out, open("/tmp/corrida_leve.json", "w"), ensure_ascii=False, indent=1)
        await br.close()

asyncio.run(main())
