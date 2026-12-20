import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = "https://bancada.listerfy.com.br/antigo.html"

async def um(pg, carro):
    u = f"{BASE}?carro={carro}&pista=rota66&auto=1&leve=1"
    erros = []
    pg.on("pageerror", lambda e: erros.append("JS:" + str(e)[:120]))
    t0 = asyncio.get_event_loop().time()
    try:
        await pg.goto(u, wait_until="domcontentloaded", timeout=45000)
    except Exception as e:
        print(f"{carro}: GOTO FALHOU {type(e).__name__}")
        return
    # espera o jogo existir (nao espera verde)
    try:
        await pg.wait_for_function("() => !!(window.__jogo && window.__jogo.estado)", timeout=25000)
    except Exception:
        print(f"{carro}: SEM __jogo em 25 s | erros={erros[:3]}")
        return
    boot = round(asyncio.get_event_loop().time() - t0, 1)
    # segura o acelerador (se for antes do verde, o jogo marca queima de largada)
    await pg.keyboard.down("Space")
    amostras = []
    for i in range(12):
        await asyncio.sleep(1.0)
        s = await pg.evaluate("() => { const s = window.__jogo.estado(); return {est: s.estado, v: s.carro&&s.carro.v, x: s.carro&&s.carro.x, rpm: s.carro&&s.carro.rpm, m: s.carro&&s.carro.marcha, f: s.fps, susp: window.__suspUlt||null, arv: s.arvore&&s.arvore.fase}; }")
        amostras.append(s)
    await pg.keyboard.up("Space")
    ult = amostras[-1]
    print(f"\n{carro}: boot {boot}s | est {ult['est']} | arv {ult['arv']} | v {ult['v']} m/s | x {ult['x']} m | rpm {ult['rpm']} | m {ult['m']} | fps {ult['f']}")
    print("   susp:", json.dumps(ult["susp"]))
    print("   v por segundo:", [a["v"] for a in amostras])
    print("   erros:", erros[:3])

async def main():
    carros = sys.argv[1].split(",") if len(sys.argv) > 1 else ["busa"]
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--disable-gpu-vsync", "--use-gl=swiftshader"])
        for c in carros:
            pg = await br.new_page(viewport={"width": 1100, "height": 620})
            await um(pg, c)
            await pg.close()
        await br.close()

asyncio.run(main())
