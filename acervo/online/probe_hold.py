import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = "https://bancada.listerfy.com.br/antigo.html"

async def um(pg, carro, pista):
    u = f"{BASE}?carro={carro}&pista={pista}&auto=1&leve=1"
    erros = []
    pg.on("pageerror", lambda e: erros.append("JS:" + str(e)[:140]))
    await pg.goto(u, wait_until="domcontentloaded", timeout=45000)
    await pg.wait_for_function("() => !!(window.__jogo && window.__jogo.estado)", timeout=30000)
    await pg.evaluate("() => { const c=document.querySelector('canvas'); if(c) c.click(); }")
    await asyncio.sleep(0.4)
    await pg.keyboard.down("Space")   # pe no fundo ANTES do verde (staging real)
    print(f"\n{carro}/{pista}: acelerador SEGURADO desde a abertura da arvore")
    amostras = []
    for i in range(60):
        await asyncio.sleep(2.0)
        s = await pg.evaluate("""() => {
            const s = window.__jogo.estado(), c = s.carro || {};
            return {t: Math.round(performance.now()/1000), est: s.estado,
                    arv: s.arvore && s.arvore.fase, v: c.v, rpm: c.rpm && Math.round(c.rpm),
                    m: c.marcha, x: c.x && Math.round(c.x), foul: s.foul};
        }""")
        amostras.append(s)
        print(f"  {s['t']:>3}s {s['est']:<8} arv={str(s['arv']):<8} v={s['v']} rpm={s['rpm']} m={s['m']} x={s['x']} foul={s['foul']}")
        if s["est"] == "fim":
            break
    await pg.keyboard.up("Space")
    vmax = max((a["v"] or 0) for a in amostras)
    print(f"  RESUMO: foul_alguma_vez={any(a['foul'] for a in amostras)} | v_max={vmax} | estados={sorted(set(a['est'] for a in amostras))}")
    print(f"  FINAL: {json.dumps(amostras[-1], ensure_ascii=False)}")
    print(f"  erros: {erros[:4]}")

async def main():
    carro = sys.argv[1] if len(sys.argv) > 1 else "ferrari"
    pista = sys.argv[2] if len(sys.argv) > 2 else "rota66"
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--disable-gpu-vsync", "--use-gl=swiftshader"])
        for c in carro.split(","):
            pg = await br.new_page(viewport={"width": 1100, "height": 620})
            try:
                await um(pg, c, pista)
            except Exception as e:
                print(f"{c}: FALHOU {type(e).__name__} {str(e)[:160]}")
            await pg.close()
        await br.close()

asyncio.run(main())
