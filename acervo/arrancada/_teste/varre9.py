import asyncio, json, itertools
from playwright.async_api import async_playwright

ZJ, ZA, LARG = 0.0, -9.0, 4.6
MEIO = (ZJ + ZA) / 2
URL = "http://127.0.0.1:8899/lab-camera.html?za=-9&larg=4.6"
HUD_TOPO, HUD_BASE = 0.124, 0.70   # medido no HUD real 16/11 (topo 89 px, base 504 px em 720)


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
        for h, zc, ay in itertools.product(
                [8.6, 9.2, 9.8, 10.4, 11.0, 11.6, 12.2, 12.8, 13.4, 14.0],
                [22.0],
                [-1.0, -0.75, -0.5, -0.25, 0.0, 0.25, 0.5, 0.75, 1.0]):
            poses.append({"nome": f"h{h}_z{int(zc)}_ay{ay}", "pos": [1.0, h, zc],
                          "alvo": [1.4, ay, -2.9], "fov": 15.5})
        res = await mede(poses)
        print(f"{'pose':22s} {'gap':>5s} {'jog%':>5s} {'rival%':>6s} {'boxJ':>22s} {'boxA':>22s} {'invHud':>6s} {'cabe':>5s}")
        linhas = []
        for pose, m in zip(poses, res):
            cabe = (m["caixaJog"][1] >= HUD_TOPO * 720 and m["caixaJog"][3] <= HUD_BASE * 720
                    and m["caixaAdv"][1] >= HUD_TOPO * 720 and m["caixaAdv"][3] <= HUD_BASE * 720)
            linhas.append((pose, m, cabe))
        for pose, m, cabe in linhas:
            if not (abs(m["gapTetoPx"]) < 900):
                continue
            print(f"{pose['nome']:22s} {m['gapTetoPx']:5d} {m['carroJogadorPct']:5.1f} {m['rivalVisivelPct']:6.1f} "
                  f"{str(m['caixaJog']):>22s} {str(m['caixaAdv']):>22s} {m['invasaoHudPx']:6.0f} {int(cabe):5d}")

        print("\n=== melhor por h: maior gap que cabe inteiro na area util ===")
        for h in sorted(set(po["pos"][1] for po in poses)):
            cand = [(m["gapTetoPx"], po, m) for po, m, cabe in linhas if po["pos"][1] == h and cabe]
            if not cand:
                print(f"h={h:<5} nenhuma pose cabe na area util")
                continue
            cand.sort(key=lambda t: -t[0])
            gap, po, m = cand[0]
            print(f"h={h:<5} gap={gap:4d}px carro={m['carroJogadorPct']:.1f}% rival={m['rivalVisivelPct']:.1f}% "
                  f"boxJ={m['caixaJog']} boxA={m['caixaAdv']} -> {po['alvo']}")
        await b.close()

asyncio.run(main())
