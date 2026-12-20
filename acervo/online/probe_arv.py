import asyncio, sys
from playwright.async_api import async_playwright

BASE = "https://bancada.listerfy.com.br/antigo.html"

async def um(pg, carro):
    u = f"{BASE}?carro={carro}&pista=rota66&auto=1&leve=1"
    erros = []
    pg.on("pageerror", lambda e: erros.append("JS:" + str(e)[:140]))
    pg.on("console", lambda m: erros.append("C:" + m.text[:140]) if m.type == "error" else None)
    await pg.goto(u, wait_until="domcontentloaded", timeout=45000)
    await pg.wait_for_function("() => !!(window.__jogo && window.__jogo.estado)", timeout=25000)
    # foco real no canvas antes de qualquer tecla
    await pg.evaluate("() => { const c = document.querySelector('canvas'); if (c) c.click(); window.focus(); }")
    await asyncio.sleep(0.5)
    await pg.keyboard.down("Space")
    print(f"\n{carro}: espaço apertado; amostrando arvore/tecla/rpm por segundo")
    for i in range(10):
        await asyncio.sleep(1.0)
        s = await pg.evaluate("""() => {
            const j = window.__jogo, s = j.estado();
            return {
              t: Math.round(performance.now()/1000),
              est: s.estado,
              arv: s.arvore ? s.arvore.fase : null,
              arvAll: s.arvore || null,
              gas: (s.tele && s.tele.teclasGas) ?? null,
              dir: (s.tele && s.tele.dirInput) ?? null,
              rpm: s.carro && s.carro.rpm,
              v: s.carro && s.carro.v,
              pg: s.carro && s.carro.pedal ? s.carro.pedal.gas : null,
            };
        }""")
        print(f"  {s['t']:>3}s arv={s['arv']} gas={s['gas']} rpm={s['rpm']} v={s['v']} pg={s['pg']}")
    print("  arvore:", s["arvAll"])
    print("  erros:", erros[:4])
    await pg.keyboard.up("Space")

async def main():
    carros = sys.argv[1].split(",") if len(sys.argv) > 1 else ["ferrari"]
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--disable-gpu-vsync", "--use-gl=swiftshader"])
        for c in carros:
            pg = await br.new_page(viewport={"width": 1100, "height": 620})
            try:
                await um(pg, c)
            except Exception as e:
                print(f"{c}: FALHOU {type(e).__name__} {e}"[:200])
            await pg.close()
        await br.close()

asyncio.run(main())
