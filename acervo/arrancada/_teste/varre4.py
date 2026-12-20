import asyncio, json, itertools, math
from playwright.async_api import async_playwright

ZJ, ZA, LARG = 0.0, -9.0, 4.6
MEIO = (ZJ+ZA)/2

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
        pg = await b.new_page(viewport={"width":1280,"height":720})
        await pg.goto("http://127.0.0.1:8899/lab-camera.html")
        await pg.wait_for_function("window.__pronto===true", timeout=60000)
        poses=[]
        # familia 1: lateral pura (yaw 0), camera por fora (z grande)
        for zc,h,fov,ax in itertools.product([16,18,20,22,24,26],[5,6,7,8,9,10],[14,15,16,17,18,19,20],[0,1,2,3]):
            poses.append({"fam":"lateral","nome":f"L_z{zc}_h{h}_f{fov}_a{ax}","pos":[0,h,zc],"alvo":[ax,1.0,MEIO+1],"fov":fov})
        # familia 2: 3/4 por dentro da arena (z<=8), camera atras do carro
        for dx,zc,h,fov,ax in itertools.product([-16,-13,-10,-7],[5.0,6.5,8.0],[2.5,4.0,5.5,7.0],[20,23,26,29,32],[2,6,10,14]):
            poses.append({"fam":"3/4","nome":f"D_dx{dx}_z{zc}_h{h}_f{fov}_a{ax}","pos":[dx,h,zc],"alvo":[ax,1.0,MEIO],"fov":fov})
        print("poses:", len(poses))
        out=[]
        B=300
        for i in range(0,len(poses),B):
            out.extend(await pg.evaluate("([l,zj,za,lg])=>window.__medeRapido(l,0,0,zj,za,lg)", [poses[i:i+B], ZJ, ZA, LARG]))
        lin=[]
        for m,pose in zip(out,poses):
            if not (m["jogDentroDoQuadro"] and m["advDentroDoQuadro"] and m["faixasDentroDoQuadro"]): continue
            if m["carroJogadorPct"] < 40 or m["rivalVisivelPct"] < 65: continue
            # yaw: angulo entre a direcao de visao e o eixo -z (0 = lateral pura)
            vx = pose["alvo"][0]-pose["pos"][0]; vz = pose["alvo"][2]-pose["pos"][2]
            yaw = math.degrees(math.atan2(abs(vx), abs(vz)))
            s  = 12 - abs(m["carroJogadorPct"]-45)*0.9
            s += min(12, m["rivalVisivelPct"]*0.12)
            s += max(-25, min(20, m["gapTetoPx"]*0.28))
            s -= max(0, yaw-25)*1.6                     # leitura lateral: pouco yaw
            s -= max(0, m["fov"]-24)*1.6                # lente longa
            s -= max(0, pose["pos"][1]-8.5)*1.3         # camera nao-drone
            s -= abs(m["centroJogPct"][0]-36)*0.6
            s -= abs(m["centroJogPct"][1]-62)*0.25
            lin.append((s,m,pose,yaw))
        for fam in ("lateral","3/4"):
            sub=[t for t in lin if t[2]["fam"]==fam]
            sub.sort(key=lambda t:-t[0])
            print(f"\n=== {fam} — {len(sub)} passam ===")
            for s,m,pose,yaw in sub[:9]:
                print(f"{pose['nome']:26s} jog={m['carroJogadorPct']:5.1f} rival={m['rivalVisivelPct']:5.1f} gapTeto={m['gapTetoPx']:5d} "
                      f"yaw={yaw:4.1f} cx={m['centroJogPct'][0]:5.1f} cy={m['centroJogPct'][1]:5.1f} vazio={m['vazioDireitaPct']:5.1f} sc={s:6.1f}")
        json.dump([{"pose":p,"m":m,"yaw":y,"sc":s} for s,m,p,y in sorted(lin,key=lambda t:-t[0])[:30]], open("/tmp/duasfam.json","w"), indent=1)
        await b.close()
asyncio.run(main())
