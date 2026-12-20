import asyncio, json, sys, os
from playwright.async_api import async_playwright
BASE = "https://bancada.listerfy.com.br/antigo.html"
OUT = "/root/bancada-online/qa"

async def um(pg, carro, pista):
    u = f"{BASE}?carro={carro}&pista={pista}&auto=1&leve=1"
    erros = []
    pg.on("pageerror", lambda e: erros.append("JS:" + str(e)[:140]))
    await pg.goto(u, wait_until="domcontentloaded", timeout=45000)
    await pg.wait_for_function("() => !!(window.__jogo && window.__jogo.estado)", timeout=30000)
    await pg.evaluate("() => { const c=document.querySelector('canvas'); if(c) c.click(); }")
    await asyncio.sleep(0.4)
    await pg.keyboard.down("Space")
    # foto da arvore durante o 'pre'
    await asyncio.sleep(3)
    await pg.screenshot(path=f"{OUT}/beta_{carro}_1arvore.png")
    await pg.wait_for_function("() => { const s=window.__jogo.estado(); return s.estado==='corrida'; }", timeout=180000, polling=400)
    await asyncio.sleep(2)
    await pg.screenshot(path=f"{OUT}/beta_{carro}_2largada.png")
    # espera passar de 40% da pista e fotografa em movimento
    await pg.wait_for_function("() => { const s=window.__jogo.estado(); return s.carro && s.carro.x > 120; }", timeout=180000, polling=400)
    s1 = await pg.evaluate("() => { const s=window.__jogo.estado(), c=s.carro; return {v:c.v, rpm:Math.round(c.rpm), m:c.marcha, x:Math.round(c.x)}; }")
    await pg.screenshot(path=f"{OUT}/beta_{carro}_3correndo.png")
    print(f"  foto em movimento: {json.dumps(s1)}")
    await pg.wait_for_function("() => window.__jogo.estado().estado==='fim'", timeout=180000, polling=400)
    await asyncio.sleep(1.5)
    await pg.screenshot(path=f"{OUT}/beta_{carro}_4resultado.png")
    fim = await pg.evaluate("""() => { const s=window.__jogo.estado(), c=s.carro||{};
        return {est:s.estado, foul:s.foul, v:c.v, x:c.x && Math.round(c.x),
                res: s.resultado ? {et: Math.round(s.resultado.et*1000)/1000, vel: s.resultado.vel} : null}; }""")
    await pg.keyboard.up("Space")
    print(f"  FIM {carro}/{pista}: {json.dumps(fim, ensure_ascii=False)}")
    print(f"  erros: {erros[:4]}")
    return fim

async def main():
    carro = sys.argv[1] if len(sys.argv) > 1 else "ferrari"
    pista = sys.argv[2] if len(sys.argv) > 2 else "rota66"
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--disable-gpu-vsync", "--use-gl=swiftshader"])
        pg = await br.new_page(viewport={"width": 1280, "height": 720})
        try:
            await um(pg, carro, pista)
        except Exception as e:
            print(f"{carro}: FALHOU {type(e).__name__} {str(e)[:200]}")
        await br.close()

asyncio.run(main())
