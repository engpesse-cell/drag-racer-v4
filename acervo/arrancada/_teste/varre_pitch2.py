import asyncio, json
from playwright.async_api import async_playwright

ZJ, ZA, LARG = 0.0, -9.0, 4.6
URL = "http://127.0.0.1:8899/lab-camera.html?za=-9&larg=4.6"
H, ZC, AX, AZ, FOV = 9.2, 22.0, 1.4, -2.9, 15.0


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(URL)
        await pg.wait_for_function("window.__pronto===true", timeout=60000)

        async def mede(poses):
            out = []
            for i in range(0, len(poses), 200):
                out.extend(await pg.evaluate(
                    "([l,zj,za,lg])=>window.__medeRapido(l,0,0,zj,za,lg)",
                    [poses[i:i + 200], ZJ, ZA, LARG]))
            return out

        # mesma trava (h=9.2 z=22), mesmo eixo (SO o pitch do alvo),
        # dominio estendido para baixo: a curva do 0.4->2.0 era monotona
        poses = []
        for i in range(17):
            ay = round(-0.8 + 0.1 * i, 1)
            poses.append({"nome": f"ay{ay:.1f}", "pos": [1.0, H, ZC],
                          "alvo": [AX, ay, AZ], "fov": FOV})
        res = await mede(poses)

        print(f"{'ay':>5} {'gap':>5} {'jog%':>6} {'riv%':>6} {'cyJ':>6} {'cyA':>6} "
              f"{'jogY':>12} {'advY':>12} {'invHud':>7}")
        bons = []
        for pose, m in zip(poses, res):
            ay = pose["alvo"][1]
            g = m["gapTetoPx"]
            print(f"{ay:5.1f} {g:5d} {m['carroJogadorPct']:6.1f} {m['rivalVisivelPct']:6.1f} "
                  f"{m['centroJogPct'][1]:6.1f} {m['centroAdvPct'][1]:6.1f} "
                  f"{str(m['caixaJog'][1:4:2] if len(m['caixaJog'])>3 else m['caixaJog']):>12} "
                  f"{str(m['caixaAdv'][1:4:2] if len(m['caixaAdv'])>3 else m['caixaAdv']):>12} "
                  f"{m['invasaoHudPx']:7.0f}")
            if (m["carroJogadorPct"] >= 40 and m["rivalVisivelPct"] >= 90
                    and m["jogNaAreaUtil"] and m["advNaAreaUtil"] and g >= 0):
                # prefere: invasao zero, cyJ ~48-52, gap 10..30px, rival folgado
                s = -abs(m["invasaoHudPx"]) * 0.05
                s -= abs(m["centroJogPct"][1] - 50) * 1.0
                s -= abs(g - 18) * 0.15
                bons.append((s, ay, m))
        bones = sorted(bons, key=lambda t: -t[0])
        if bones:
            s, ay, m = bones[0]
            print(f"\nELEITO ay={ay:.1f} invHud={m['invasaoHudPx']:.0f}px cyJ={m['centroJogPct'][1]:.1f}%"
                  f" gap={m['gapTetoPx']}px jog={m['carroJogadorPct']:.1f}% rival={m['rivalVisivelPct']:.1f}%")
            json.dump({"ay": ay, "h": H, "z": ZC, "fov": FOV, **{k: m[k] for k in
                       ("gapTetoPx", "carroJogadorPct", "rivalVisivelPct",
                        "centroJogPct", "centroAdvPct", "invasaoHudPx")}},
                      open("/tmp/pitch_eleito2.json", "w"))
        else:
            print("\nNENHUM ay do dominio passa todos os portoes")
        await b.close()

asyncio.run(main())
