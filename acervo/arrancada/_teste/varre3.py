import asyncio, json, itertools
from playwright.async_api import async_playwright

LAYOUT = ("arte 9m/4.6", 0.0, -9.0, 4.6)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
        pg = await b.new_page(viewport={"width":1280,"height":720})
        await pg.goto("http://127.0.0.1:8899/lab-camera.html")
        await pg.wait_for_function("window.__pronto===true", timeout=60000)
        nome, zj, za, larg = LAYOUT
        meio = (zj+za)/2
        poses=[]
        for zc, h, fov, ax, dz in itertools.product(
            [20,22,24,26,28], [6.0,6.5,7.0,7.5,8.0,8.5,9.0], [13,14,15,16,17,18,19,20], [0,0.5,1.0,1.5,2.0,3.0], [-1,0,1]):
            poses.append({"nome":f"z{zc}_h{h}_f{fov}_ax{ax}_dz{dz}","pos":[0,h,zc],"alvo":[ax,1.0,meio+dz],"fov":fov})
        print("poses:", len(poses))
        out=[]
        B=300
        for i in range(0,len(poses),B):
            out.extend(await pg.evaluate("([l,zj,za,lg])=>window.__medeRapido(l,0,0,zj,za,lg)", [poses[i:i+B], zj, za, larg]))
        lin=[]
        for m,pose in zip(out,poses):
            if not (m["jogDentroDoQuadro"] and m["advDentroDoQuadro"] and m["faixasDentroDoQuadro"]): continue
            if m["carroJogadorPct"] < 40: continue
            if m["rivalVisivelPct"] < 70: continue
            # nota: composicao (carro esquerda ~36%), empilhamento, lente longa, camera baixa, vazio controlado
            s  = 0
            s -= abs(m["carroJogadorPct"]-44)*1.2
            s += min(12, m["rivalVisivelPct"]*0.12)
            s += max(-25, min(25, m["gapTetoPx"]*0.35))
            s -= max(0, m["fov"]-17)*2.2
            s -= max(0, pose["pos"][1]-7.5)*2.5
            s -= abs(m["centroJogPct"][0]-36)*0.7
            s -= abs(m["centroJogPct"][1]-60)*0.35
            lin.append((s,m,pose))
        lin.sort(key=lambda t:-t[0])
        print(f"=== {nome} — {len(lin)} poses passam os muros ===")
        for s,m,pose in lin[:14]:
            print(f"{pose['nome']:22s} jog={m['carroJogadorPct']:5.1f} rival={m['rivalVisivelPct']:5.1f} gapTeto={m['gapTetoPx']:5d} "
                  f"cx={m['centroJogPct'][0]:5.1f} cy={m['centroJogPct'][1]:5.1f} vazio={m['vazioDireitaPct']:5.1f} sc={s:6.1f}")
        json.dump([{"pose":p,"m":m,"sc":s} for s,m,p in lin[:40]], open("/tmp/fino.json","w"), indent=1)
        await b.close()
asyncio.run(main())
