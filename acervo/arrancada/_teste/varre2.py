import asyncio, json, itertools, sys
from playwright.async_api import async_playwright

LAYOUTS = [
    ("atual 4m/3.7", 0.0, -4.0, 3.7),
    ("arte 9m/4.6", 0.0, -9.0, 4.6),
    ("meio 6m/4.0", 0.0, -6.0, 4.0),
]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
        pg = await b.new_page(viewport={"width":1280,"height":720})
        errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://127.0.0.1:8899/lab-camera.html")
        await pg.wait_for_function("window.__pronto===true", timeout=60000)

        poses=[]
        for zc, h, fov, ax in itertools.product([12,15,18,21,24],[3.0,4.5,6.0,7.5,9.0],[15,17,19,21,24],[-2,0,3,6]):
            poses.append({"nome":f"z{zc}_h{h}_f{fov}_ax{ax}","pos":[ax*0+0,h,zc],"alvo":[ax,1.0,"MEIO"],"fov":fov})
        print("poses por layout:", len(poses))

        for nome, zj, za, larg in LAYOUTS:
            meio = (zj+za)/2
            lista=[dict(p, alvo=[p["alvo"][0], p["alvo"][1], meio]) for p in poses]
            out=[]
            B=300
            for i in range(0,len(lista),B):
                out.extend(await pg.evaluate("([l,zj,za,lg])=>window.__medeRapido(l,0,0,zj,za,lg)", [lista[i:i+B], zj, za, larg]))
            def score(m):
                if m["carroJogadorPct"] < 40: return -999
                if not (m["jogDentroDoQuadro"] and m["advDentroDoQuadro"] and m["faixasDentroDoQuadro"]): return -900
                s = min(m["carroJogadorPct"],56)*1.1 + m["rivalVisivelPct"]*0.55
                s += max(-20, min(20, m["gapTetoPx"]*0.25))
                s -= max(0, m["fov"]-24)*1.4          # premia lente longa
                s += max(-14, min(0, (7-m["h"])))     # camera baixa e' melhor
                s -= abs(m["centroJogPct"][0]-37)*0.5
                return s
            linhas=[]
            for m,pose in zip(out,lista):
                m2 = dict(m); m2["h"]=pose["pos"][1]
                linhas.append((score(m2), m, pose))
            linhas.sort(key=lambda t:-t[0])
            print(f"\n=== LAYOUT {nome} ===")
            for s,m,pose in linhas[:8]:
                print(f"{pose['nome']:18s} jog={m['carroJogadorPct']:5.1f} rivalVis={m['rivalVisivelPct']:5.1f} "
                      f"sepY={m['separacaoVerticalPct']:5.1f} gapTeto={m['gapTetoPx']:5d}px cx={m['centroJogPct'][0]:5.1f} "
                      f"cy={m['centroJogPct'][1]:5.1f} vazio={m['vazioDireitaPct']:5.1f} sc={s:6.1f}")
                print(f"                   pos=[{pose['pos'][0]},{pose['pos'][1]},{pose['pos'][2]}] alvo=[{pose['alvo'][0]},{pose['alvo'][1]:.1f},{pose['alvo'][2]:.1f}] fov={pose['fov']} boxJ={m['caixaJog']} boxA={m['caixaAdv']}")
        if errs: print("ERROS", errs[:4])
        await b.close()
asyncio.run(main())
