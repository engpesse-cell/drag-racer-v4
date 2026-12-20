import asyncio, json
from playwright.async_api import async_playwright

ZJ, ZA, LARG = 0.0, -9.0, 4.6
URL = "http://127.0.0.1:8899/lab-camera.html?za=-9&larg=4.6"

# PONTO MEDIDO (/tmp/eleito.json): h=9.2  z=22  ax=1.4  az=-2.9  fov=15.0
# TRAVA h e z; varre SO o pitch do alvo: ay 0.4 -> 2.0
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

        poses = []
        for i in range(17):
            ay = round(0.4 + 0.1 * i, 1)
            poses.append({"nome": f"ay{ay:.1f}", "pos": [1.0, H, ZC],
                          "alvo": [AX, ay, AZ], "fov": FOV})
        res = await mede(poses)

        print(f"{'ay':>4} {'gapTeto':>8} {'jog%':>6} {'rival%':>7} {'cyJ':>6} {'cyA':>6} {'invHud':>7}")
        melhor = None
        for pose, m in zip(poses, res):
            g = m["gapTetoPx"]
            # pontua: rival acima do teto do jogador, jogador ~43% da largura,
            # jogador ~37% do eixo x, subir o quanto baste (gap 8..24px)
            s = 0.0
            s -= abs(m["carroJogadorPct"] - 43) * 1.6
            s -= abs(m["centroJogPct"][0] - 37) * 0.7
            s -= abs(m["centroJogPct"][1] - 46) * 1.2
            s += min(10, g * 0.25) if g > 0 else g * 2.0
            if m["rivalVisivelPct"] < 90:
                s -= (90 - m["rivalVisivelPct"])
            s -= max(0, m["invasaoHudPx"]) * 0.02
            print(f"{pose['alvo'][1]:4.1f} {g:8d} {m['carroJogadorPct']:6.1f} "
                  f"{m['rivalVisivelPct']:7.1f} {m['centroJogPct'][1]:6.1f} "
                  f"{m['centroAdvPct'][1]:6.1f} {m['invasaoHudPx']:7.0f}   sc={s:5.1f}"
                  f"{'  <<< ELEITO' if melhor is None or s > melhor[0] else ''}")
            if melhor is None or s > melhor[0]:
                melhor = (s, pose, m)
        s, pose, m = melhor
        print(f"\nELEITO ay={pose['alvo'][1]:.1f}  gap={m['gapTetoPx']}px  jog={m['carroJogadorPct']:.1f}%"
              f"  rival={m['rivalVisivelPct']:.1f}%  sc={s:.1f}")
        json.dump({"ay": pose["alvo"][1], "gapTetoPx": m["gapTetoPx"],
                   "carroJogadorPct": m["carroJogadorPct"],
                   "rivalVisivelPct": m["rivalVisivelPct"],
                   "centroJogPct": m["centroJogPct"], "invasaoHudPx": m["invasaoHudPx"]},
                  open("/tmp/pitch_eleito.json", "w"))
        await b.close()

asyncio.run(main())
