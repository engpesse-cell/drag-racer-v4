import asyncio, json, sys
from playwright.async_api import async_playwright

Q = sys.argv[1] if len(sys.argv) > 1 else "za=-9&larg=4.6"
VP = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (1280,720)
NOMES = sys.argv[4].split(",") if len(sys.argv) > 4 else ["lado","ladoBaixo","ladoLonge","paralela","largada"]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
        pg = await b.new_page(viewport={"width":VP[0],"height":VP[1]})
        errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(f"http://127.0.0.1:8899/lab-camera.html?{Q}")
        await pg.wait_for_function("window.__pronto===true", timeout=60000)
        print(f"SET {await pg.evaluate('window.__setLab')}  VIEWPORT {VP}  aspecto={VP[0]/VP[1]:.3f}")
        for n in NOMES:
            r = await pg.evaluate("n=>window.__plano(n)", n)
            print(f"{n:11s} fov={r['fov']:5.1f} carro={r['carroJogadorPct']:5.1f}% rival={r['rivalVisivelPct']:5.1f}% "
                  f"gapTeto={r['gapTetoPx']:5d}px dentro=J{int(r['jogDentroDoQuadro'])}A{int(r['advDentroDoQuadro'])}F{int(r['faixasDentroDoQuadro'])} "
                  f"cx={r['centroJogPct'][0]:5.1f} cy={r['centroJogPct'][1]:5.1f}")
        if errs: print("ERROS", errs[:3])
        await b.close()
asyncio.run(main())
