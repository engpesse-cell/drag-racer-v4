import asyncio, json, itertools
from playwright.async_api import async_playwright

ZJ, ZA, LARG = 0.0, -9.0, 4.6
MEIO=(ZJ+ZA)/2

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
        pg = await b.new_page(viewport={"width":1280,"height":720})
        await pg.goto("http://127.0.0.1:8899/lab-camera.html")
        await pg.wait_for_function("window.__pronto===true", timeout=60000)
        poses=[]
        for zc,h,fov,ax,ay,az in itertools.product(
            [21,22,23],[8.0,8.6,9.2],[14.0,14.5,15.0,15.5,16.0],[0.6,1.0,1.4],[0.9,1.1,1.3],[MEIO+1.6,MEIO+1.0,MEIO+0.4]):
            poses.append({"nome":f"z{zc}_h{h}_f{fov}_ax{ax}_ay{ay}_az{round(az,2)}","pos":[0,h,zc],"alvo":[ax,ay,az],"fov":fov})
        out=[]
        B=300
        for i in range(0,len(poses),B):
            out.extend(await pg.evaluate("([l,zj,za,lg])=>window.__medeRapido(l,0,0,zj,za,lg)", [poses[i:i+B],ZJ,ZA,LARG]))
        lin=[]
        for m,pose in zip(out,poses):
            if m["carroJogadorPct"] < 42 or m["rivalVisivelPct"] < 95: continue
            if not (m["jogDentroDoQuadro"] and m["advDentroDoQuadro"] and m["faixasDentroDoQuadro"]): continue
            s = 10-abs(m["carroJogadorPct"]-44.5)*1.5
            s -= abs(m["centroJogPct"][0]-38)*0.8
            s -= abs(m["centroJogPct"][1]-64)*0.4
            s += min(8, m["gapTetoPx"]*0.2)
            s -= max(0, 15-m["fov"])*0.8
            lin.append((s,m,pose))
        lin.sort(key=lambda t:-t[0])
        print(f"{len(lin)} poses passam")
        for s,m,pose in lin[:12]:
            print(f"{pose['nome']:34s} jog={m['carroJogadorPct']:5.1f} rival={m['rivalVisivelPct']:5.1f} gap={m['gapTetoPx']:4d} "
                  f"cx={m['centroJogPct'][0]:5.1f} cy={m['centroJogPct'][1]:5.1f} vazio={m['vazioDireitaPct']:5.1f} sc={s:5.1f}")
        if lin: json.dump(lin[0][2], open("/tmp/eleito.json","w"))
        await b.close()
asyncio.run(main())
