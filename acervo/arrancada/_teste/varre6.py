import asyncio, json, itertools
from playwright.async_api import async_playwright

ZJ,ZA,LARG = 0.0,-9.0,4.6
MEIO=(ZJ+ZA)/2

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
        for (W,H) in [(1280,720),(1600,684),(1024,768)]:
            pg = await b.new_page(viewport={"width":W,"height":H})
            await pg.goto("http://127.0.0.1:8899/lab-camera.html?za=-9&larg=4.6")
            await pg.wait_for_function("window.__pronto===true", timeout=60000)
            poses=[]
            for zc,h,fov,ax,ay,az in itertools.product([19,20,21,22],[7.8,8.2,8.6,9.0],
                    [14.0,14.5,15.0,15.5,16.0],[1.0,1.4],[0.0,0.3,0.6,0.9],[MEIO+1.0,MEIO+1.6,MEIO+2.2]):
                poses.append({"nome":f"z{zc}_h{h}_f{fov}_ax{ax}_ay{ay}_az{round(az,1)}","pos":[0,h,zc],"alvo":[ax,ay,az],"fov":fov})
            out=[]
            for i in range(0,len(poses),300):
                out.extend(await pg.evaluate("([l,zj,za,lg])=>window.__medeRapido(l,0,0,zj,za,lg)",[poses[i:i+300],ZJ,ZA,LARG]))
            ok=[]
            for m,pose in zip(out,poses):
                if not (m["jogDentroDoQuadro"] and m["advDentroDoQuadro"] and m["faixasDentroDoQuadro"]): continue
                if m["carroJogadorPct"]<40 or m["rivalVisivelPct"]<95: continue
                s = 10-abs(m["carroJogadorPct"]-44.0)*1.6 - abs(m["centroJogPct"][0]-37)*0.7
                s += min(10, m["gapTetoPx"]*0.2) - abs(m["centroJogPct"][1]-57)*0.5
                ok.append((s,m,pose))
            ok.sort(key=lambda t:-t[0])
            print(f"\n### {W}x{H} (aspecto {W/H:.3f}) — {len(ok)} passam tudo")
            for s,m,pose in ok[:5]:
                print(f"  {pose['nome']:30s} carro={m['carroJogadorPct']:5.1f}% rival={m['rivalVisivelPct']:5.1f}% gap={m['gapTetoPx']:4d} "
                      f"cx={m['centroJogPct'][0]:5.1f} cy={m['centroJogPct'][1]:5.1f} vazio={m['vazioDireitaPct']:5.1f} sc={s:5.1f}")
            await pg.close()
        await b.close()
asyncio.run(main())
