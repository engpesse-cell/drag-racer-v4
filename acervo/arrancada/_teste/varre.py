import asyncio, json, itertools, sys
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
        pg = await b.new_page(viewport={"width":1280,"height":720})
        errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://127.0.0.1:8899/lab-camera.html")
        await pg.wait_for_function("window.__pronto===true", timeout=60000)

        poses=[]
        for dxc, zc, h, fov, ax, ay, az in itertools.product(
            [-16,-11,-7,-3,0],[9,12,15,18,21],[2.2,3.5,5.0,7.0,9.5],[17,20,24,28,33],[0,5,10],[0.7,1.2],[-2.0]):
            poses.append({"nome":f"dx{dxc}_z{zc}_h{h}_f{fov}_a{ax},{ay},{az}",
                          "pos":[dxc,h,zc],"alvo":[ax,ay,az],"fov":fov})
        print("poses:", len(poses))
        out=[]
        B=400
        for i in range(0,len(poses),B):
            chunk = poses[i:i+B]
            r = await pg.evaluate("l=>window.__medeRapido(l,0,0)", chunk)
            out.extend(r)
        def score(m, nome):
            if m["carroJogadorPct"] < 40: return -999
            s = 0
            s += min(m["carroJogadorPct"], 55) * 1.2
            s += m["rivalVisivelPct"] * 0.5
            s += (1 - min(1, m["vazioDireitaPct"]/60)) * 12
            s -= max(0, m["fov"]-26)*0.9            # lente longa
            s -= max(0, m["pos"][1] if "pos" in m else 0)
            if not (m["jogDentroDoQuadro"] and m["advDentroDoQuadro"] and m["faixasDentroDoQuadro"]): s -= 60
            cx = m["centroJogPct"][0]
            s -= abs(cx-36)*0.55
            return s
        ranked = sorted(zip(out, poses), key=lambda t: -score(t[0], t[1]["nome"]))
        for m,pose in ranked[:18]:
            print(f"{pose['nome']:26s} jog={m['carroJogadorPct']:5.1f} rivalVis={m['rivalVisivelPct']:5.1f} "
                  f"sepY={m['separacaoVerticalPct']:5.1f} cx={m['centroJogPct'][0]:5.1f} cy={m['centroJogPct'][1]:5.1f} "
                  f"vazio={m['vazioDireitaPct']:5.1f} in={int(m['jogDentroDoQuadro'])}{int(m['advDentroDoQuadro'])}{int(m['faixasDentroDoQuadro'])} "
                  f"score={score(m,pose['nome']):6.1f}")
        json.dump([{"pose":p,"m":m} for m,p in ranked[:60]], open("/tmp/rank1.json","w"), indent=1)
        if errs: print("ERROS", errs[:4])
        await b.close()
asyncio.run(main())
