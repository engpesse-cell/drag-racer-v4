import asyncio, json, itertools
from playwright.async_api import async_playwright

ZJ,ZA,LARG = 0.0,-9.0,4.6
MEIO=(ZJ+ZA)/2

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
        pg = await b.new_page(viewport={"width":1280,"height":720})
        await pg.goto("http://127.0.0.1:8899/lab-camera.html?za=-9&larg=4.6")
        await pg.wait_for_function("window.__pronto===true", timeout=60000)
        poses=[]
        for zc,h,fov,ax,ay,az in itertools.product(
            [17,19,21,23,25],[6.5,7.5,8.5,9.5,10.5],
            [13.0,14.0,15.0,16.0,17.0,18.0],[0.8,1.2,1.6],
            [-1.0,-0.3,0.4,1.0],[MEIO+0.5,MEIO+1.5,MEIO+2.5,MEIO+3.5]):
            poses.append({"nome":f"z{zc}_h{h}_f{fov}_ax{ax}_ay{ay}_az{round(az,1)}","pos":[0,h,zc],"alvo":[ax,ay,az],"fov":fov})
        print("poses:",len(poses))
        out=[]
        for i in range(0,len(poses),300):
            out.extend(await pg.evaluate("([l,zj,za,lg])=>window.__medeRapido(l,0,0,zj,za,lg)",[poses[i:i+300],ZJ,ZA,LARG]))
        ok=[]
        for m,pose in zip(out,poses):
            if m["carroJogadorPct"]<40 or m["rivalVisivelPct"]<90: continue
            if not (m["jogNaAreaUtil"] and m["advNaAreaUtil"]): continue
            if m["gapTetoPx"] < -12: continue
            s = 12 - abs(m["carroJogadorPct"]-43)*1.6 - abs(m["centroJogPct"][0]-37)*0.7
            s += min(10, m["gapTetoPx"]*0.25) - abs(m["centroJogPct"][1]-46)*1.2
            s -= max(0, m["fov"]-18)*1.2 - max(0, pose["pos"][1]-9.5)*1.5
            ok.append((s,m,pose))
        ok.sort(key=lambda t:-t[0])
        print(f"{len(ok)} passam: carro>=40%, rival>=90%, ambos na area util, rival acima")
        for s,m,pose in ok[:14]:
            print(f"{pose['nome']:32s} carro={m['carroJogadorPct']:5.1f}% rival={m['rivalVisivelPct']:5.1f}% gap={m['gapTetoPx']:4d} "
                  f"cx={m['centroJogPct'][0]:5.1f} cy={m['centroJogPct'][1]:5.1f} inv={m['invasaoHudPx']:4d}px sc={s:5.1f} boxJ={m['caixaJog']} boxA={m['caixaAdv']}")
        if ok: json.dump(ok[0][2], open("/tmp/eleito2.json","w"))
        await b.close()
asyncio.run(main())
