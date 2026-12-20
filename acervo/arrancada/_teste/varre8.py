import asyncio, json, itertools
from playwright.async_api import async_playwright

ZJ, ZA, LARG = 0.0, -9.0, 4.6
MEIO = (ZJ + ZA) / 2
URL = "http://127.0.0.1:8899/lab-camera.html?za=-9&larg=4.6"


def linha(tag, m):
    return (f"{tag:26s} gap={m['gapTetoPx']:6d}px jog={m['carroJogadorPct']:5.1f}% "
            f"rival={m['rivalVisivelPct']:5.1f}% boxJ={m['caixaJog']} boxA={m['caixaAdv']} "
            f"cyJ={m['centroJogPct'][1]:5.1f} cyA={m['centroAdvPct'][1]:5.1f} invHud={m['invasaoHudPx']:4.0f}")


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

        # ---------------------------------------------------------------- A
        # ponto medido (eleito.json): h=9,2  z=22  ax=1,4  az=-2,9  fov=15,0
        # varre SO o pitch do alvo: ay 0,4 -> 2,0
        print("=== A) TRAVA h=9.2 z=22 (ponto medido), varre ay 0.4->2.0 ===")
        poses = []
        for i in range(17):
            ay = round(0.4 + 0.1 * i, 1)
            poses.append({"nome": f"ay{ay:.1f}", "pos": [1.0, 9.2, 22.0],
                          "alvo": [1.4, ay, -2.9], "fov": 15.0})
        res = await mede(poses)
        for pose, m in zip(poses, res):
            print(linha(pose["nome"], m))
        gaps = [m["gapTetoPx"] for m in res]
        print(f"A) gap min={min(gaps)} max={max(gaps)}  negativo? {min(gaps) < 0}")

        # ---------------------------------------------------------------- B
        # hipotese do regente: sinal da camera trocado. mesmas poses, z negativo.
        print("\n=== B) SINAL INVERTIDO: z=-22 (mesma varredura) ===")
        posesB = [dict(p) for p in poses]
        for p in posesB:
            p["pos"] = [1.0, 9.2, -22.0]
            p["alvo"] = [1.4, p["alvo"][1], -2.9]
        resB = await mede(posesB)
        for pose, m in zip(posesB, resB):
            print(linha(pose["nome"], m))
        gapsB = [m["gapTetoPx"] for m in resB]
        print(f"B) gap min={min(gapsB)} max={max(gapsB)}")

        # ---------------------------------------------------------------- C
        # de onde sai -820? varre a grade do varre7 (7200 poses) SEM filtro
        # e mostra as piores / melhores.
        print("\n=== C) grade varre7 (7200 poses) sem filtro: quem da gap negativo ===")
        grid = []
        for zc, h, fov, ax, ay, az in itertools.product(
                [17, 19, 21, 23, 25], [6.5, 7.5, 8.5, 9.5, 10.5],
                [13.0, 14.0, 15.0, 16.0, 17.0, 18.0], [0.8, 1.2, 1.6],
                [-1.0, -0.3, 0.4, 1.0], [MEIO + 0.5, MEIO + 1.5, MEIO + 2.5, MEIO + 3.5]):
            grid.append({"nome": f"z{zc}_h{h}_f{fov}_ax{ax}_ay{ay}_az{round(az,1)}",
                         "pos": [0, h, zc], "alvo": [ax, ay, az], "fov": fov})
        print("poses:", len(grid))
        gr = await mede(grid)
        neg = [(m["gapTetoPx"], g, m) for g, m in zip(grid, gr)]
        neg.sort(key=lambda t: t[0])
        print("piores 6 gaps:")
        for gap, g, m in neg[:6]:
            print(linha(g["nome"], m))
        print("melhores 6 gaps:")
        for gap, g, m in neg[-6:]:
            print(linha(g["nome"], m))
        n_neg = sum(1 for gap, _, _ in neg if gap < 0)
        print(f"C) {n_neg}/{len(neg)} poses com gap negativo")

        await b.close()

asyncio.run(main())
