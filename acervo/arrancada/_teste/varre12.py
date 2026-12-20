import asyncio, math
from playwright.async_api import async_playwright

HUD_BASE = 0.70 * 720
W, H = 1280, 720
LARG = 4.6


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        pg = await b.new_page(viewport={"width": W, "height": H})
        await pg.goto("http://127.0.0.1:8899/lab-camera.html?za=-9&larg=4.6")
        await pg.wait_for_function("window.__pronto===true", timeout=180000)

        async def mede(poses):
            out = []
            for i in range(0, len(poses), 200):
                out.extend(await pg.evaluate("([l,zj,za,lg])=>window.__medeRapido(l,0,0,zj,za,lg)",
                                             [poses[i:i + 200], 0.0, -9.0, LARG]))
            return out

        print(f"{'h':>4s} {'tanH':>7s} {'larg%':>6s} {'ay':>6s} {'gap':>5s} {'span':>5s} {'topo':>5s} {'base':>5s}  boxes")
        for h in (9.2, 9.6, 10.0, 10.4, 10.8, 11.2):
            for tan in (0.2465, 0.2520):
                fov = 2 * math.atan(tan / (W / H)) * 180 / math.pi
                ay_list = [round(-6 + 0.1 * i, 1) for i in range(81)]
                poses = [{"nome": f"ay{a}", "pos": [1.0, h, 22.0], "alvo": [1.4, a, -2.9], "fov": round(fov, 3)}
                         for a in ay_list]
                res = await mede(poses)
                cand = []
                for a, pose, r in zip(ay_list, poses, res):
                    bj, ba = r["caixaJog"], r["caixaAdv"]
                    if not (math.isfinite(ba[1]) and math.isfinite(bj[3])):
                        continue
                    topo, base = ba[1], HUD_BASE - bj[3]
                    if topo < 0 or base < 0:
                        continue
                    cand.append((abs(topo - base), a, r, bj, ba, r["caixaJog"][3] - r["caixaAdv"][1], topo, base))
                if not cand:
                    print(f"{h:4.1f} {tan:7.4f} nenhuma pose cabe")
                    continue
                cand.sort(key=lambda t: t[0])
                _, a, r, bj, ba, span, topo, base = cand[0]
                print(f"{h:4.1f} {tan:7.4f} {r['carroJogadorPct']:6.1f} {a:6.2f} {r['gapTetoPx']:5d} {span:5d} "
                      f"{topo:5.0f} {base:5.0f}  {bj}/{ba}")
        await b.close()

asyncio.run(main())
