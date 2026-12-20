import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = "https://bancada.listerfy.com.br/antigo.html"

async def um(pg, carro, pista):
    u = f"{BASE}?carro={carro}&pista={pista}&auto=1&leve=1"
    erros = []
    pg.on("pageerror", lambda e: erros.append("JS:" + str(e)[:140]))
    await pg.goto(u, wait_until="domcontentloaded", timeout=45000)
    await pg.wait_for_function("() => !!(window.__jogo && window.__jogo.estado)", timeout=30000)
    print(f"\n{carro}/{pista}: HUMANO — sem tecla ate o verde, depois acelerador")

    # espera o verde SEM tocar em nada
    await pg.wait_for_function(
        "() => { const s = window.__jogo.estado(); return s.arvore && s.arvore.fase === 'verde'; }",
        timeout=120000, polling=500)
    t_verde = await pg.evaluate("() => Math.round(performance.now()/1000)")
    print(f"  VERDE aos {t_verde}s (sem tocar em nada) — acelerando agora")
    await pg.keyboard.down("Space")

    amostras = []
    for i in range(45):
        await asyncio.sleep(2.0)
        s = await pg.evaluate("""() => {
            const s = window.__jogo.estado(), c = s.carro || {};
            return {t: Math.round(performance.now()/1000), est: s.estado,
                    arv: s.arvore && s.arvore.fase, km: c.km, v: c.v,
                    rpm: c.rpm && Math.round(c.rpm), m: c.marcha, x: c.x && Math.round(c.x),
                    foul: s.foul, res: s.resultado ? {et: s.resultado.et} : null};
        }""")
        amostras.append(s)
        print(f"  {s['t']:>3}s {s['est']:<8} v={s['v']} rpm={s['rpm']} m={s['m']} x={s['x']} km={s['km']} foul={s['foul']}")
        if s["est"] == "fim":
            break
    await pg.keyboard.up("Space")
    vel = [a["v"] for a in amostras]
    print(f"  v min/max: {min(vel)} / {max(vel)}  | marchas vistas: {sorted(set(a['m'] for a in amostras))}")
    print(f"  FINAL: {json.dumps(amostras[-1], ensure_ascii=False)}")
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
