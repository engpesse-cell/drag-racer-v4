import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = "https://bancada.listerfy.com.br/antigo.html"

async def main():
    carro = sys.argv[1] if len(sys.argv) > 1 else "ferrari"
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--disable-gpu-vsync", "--use-gl=swiftshader"])
        pg = await br.new_page(viewport={"width": 1280, "height": 720})
        logs, erros = [], []
        pg.on("console", lambda m: logs.append(m.text[:150]))
        pg.on("pageerror", lambda e: erros.append(str(e)[:150]))
        await pg.goto(f"{BASE}?carro={carro}&pista=rota66&auto=1&leve=1", wait_until="domcontentloaded", timeout=60000)
        t0 = await pg.evaluate("() => performance.now()")
        print(f"{carro}: esperando MONTAGEM do modelo (ate 150 s de relogio da pagina)")
        try:
            await pg.wait_for_function(
                "() => { const j = window.__jogo; if (!j) return false; const s = j.estado(); "
                "return !!(s && s.arvore && s.arvore.t > 0.001); }",
                timeout=150000, polling=1000)
            ok = True
        except Exception:
            ok = False
        t1 = await pg.evaluate("() => performance.now()")
        print(f"  montou={ok} em {round((t1-t0)/1000,1)} s de pagina")
        for l in logs:
            if any(k in l for k in ("MONTAGL", "RODAS", "susp", "carreg", "Draco")):
                print("   |", l)
        print("  erros:", erros[:4])
        await pg.screenshot(path=f"/root/bancada-online/qa/full_{carro}_parado.png")
        await br.close()

asyncio.run(main())
