import asyncio, sys
from playwright.async_api import async_playwright

Q = sys.argv[1]; W,H = int(sys.argv[2]), int(sys.argv[3]); SAIDA = sys.argv[4]
NOMES = sys.argv[5].split(",") if len(sys.argv) > 5 else ["lado"]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
        pg = await b.new_page(viewport={"width":W,"height":H})
        await pg.goto(f"http://127.0.0.1:8899/lab-camera.html?{Q}")
        await pg.wait_for_function("window.__pronto===true", timeout=60000)
        for n in NOMES:
            r = await pg.evaluate("n=>window.__plano(n,60)", n)
            f = f"{SAIDA}_{n}.png"
            await pg.screenshot(path=f)
            print(f"{f} carro={r['carroJogadorPct']}% rival={r['rivalVisivelPct']}% gap={r['gapTetoPx']} in=J{int(r['jogDentroDoQuadro'])}A{int(r['advDentroDoQuadro'])}F{int(r['faixasDentroDoQuadro'])} cx={r['centroJogPct'][0]} cy={r['centroJogPct'][1]}")
        await b.close()
asyncio.run(main())
