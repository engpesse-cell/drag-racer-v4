import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = "https://bancada.listerfy.com.br/antigo.html"

async def um(pg, carro, pista):
    # SEM tocar em tecla nenhuma: a arvore tem de abrir sozinha (modo auto)
    u = f"{BASE}?carro={carro}&pista={pista}&auto=1&leve=1"
    erros = []
    pg.on("pageerror", lambda e: erros.append("JS:" + str(e)[:140]))
    await pg.add_init_script("window.__t0 = performance.now();")
    await pg.goto(u, wait_until="domcontentloaded", timeout=45000)
    await pg.wait_for_function("() => !!(window.__jogo && window.__jogo.estado)", timeout=30000)
    print(f"\n{carro}/{pista}: nenhuma tecla; arvore deve abrir sozinha")
    vistos = []
    for i in range(30):
        await asyncio.sleep(2.0)
        s = await pg.evaluate("""() => {
            const j = window.__jogo, s = j.estado(), c = s.carro || {};
            return {t: Math.round(performance.now()/1000), est: s.estado,
                    arv: s.arvore && s.arvore.fase, at: s.arvore && Math.round(s.arvore.t*100)/100,
                    km: c.km, v: c.v, rpm: c.rpm && Math.round(c.rpm), m: c.marcha,
                    x: c.x && Math.round(c.x),
                    res: s.resultado ? {et: s.resultado.et, vel: s.resultado.vel} : null};
        }""")
        vistos.append(s)
        print(f"  {s['t']:>3}s {s['est']:<8} arv={s['arv']:<8} t={s['at']} v={s['v']} rpm={s['rpm']} m={s['m']} x={s['x']} res={s['res']}")
        if s["est"] == "fim":
            break
    # classifica
    fases = [s["arv"] for s in vistos]
    ests = [s["est"] for s in vistos]
    print(f"  RESUMO {carro}/{pista}: fases={fases} estados={ests}")
    print(f"  FINAL: {json.dumps(vistos[-1], ensure_ascii=False)}")
    print(f"  erros: {erros[:4]}")

async def main():
    carro = sys.argv[1] if len(sys.argv) > 1 else "ferrari"
    pista = sys.argv[2] if len(sys.argv) > 2 else "rota66"
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--disable-gpu-vsync", "--use-gl=swiftshader"])
        pg = await br.new_page(viewport={"width": 1100, "height": 620})
        try:
            await um(pg, carro, pista)
        except Exception as e:
            print(f"{carro}: FALHOU {type(e).__name__} {str(e)[:160]}")
        await br.close()

asyncio.run(main())
