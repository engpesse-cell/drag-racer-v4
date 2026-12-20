import asyncio, json, sys
from playwright.async_api import async_playwright

VP = (1280, 720)
if len(sys.argv) > 2:
    VP = (int(sys.argv[1]), int(sys.argv[2]))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
        pg = await b.new_page(viewport={"width":VP[0],"height":VP[1]})
        errs=[]
        pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
        pg.on("pageerror", lambda e: errs.append("PAGEERROR "+str(e)))
        await pg.goto("http://127.0.0.1:8899/lab-camera.html")
        await pg.wait_for_function("window.__pronto===true", timeout=60000)
        print("VIEWPORT", VP)
        todos = await pg.evaluate("Object.keys(Cameras.PLANOS)")
        for n in todos:
            r = await pg.evaluate("n=>window.__plano(n)", n)
            print(f"{n:12s} fov={r['fov']:5.1f} jog={r['carroJogadorPct']:5.1f}% adv={r['carroRivalPct']:5.1f}% "
                  f"sepY={r['separacaoVerticalPct']:5.1f}% sobrep={r['sobreposicaoPct']:5.1f}% "
                  f"dentro=J{int(r['jogDentroDoQuadro'])}/A{int(r['advDentroDoQuadro'])}/F{int(r['faixasDentroDoQuadro'])} "
                  f"centroJ={r['centroJogPct']} centroA={r['centroAdvPct']} vazioDir={r['vazioDireitaPct']}%")
        if errs: print("ERROS:", errs[:6])
        await b.close()

asyncio.run(main())
