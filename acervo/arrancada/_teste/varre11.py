import asyncio, math
from playwright.async_api import async_playwright

HUD_BASE = 0.70 * 720          # 504 px
W, H = 1280, 720
LARG = 4.6


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        pg = await b.new_page(viewport={"width": W, "height": H})
        await pg.goto("http://127.0.0.1:8899/lab-camera.html?za=-9&larg=4.6")
        await pg.wait_for_function("window.__pronto===true", timeout=180000)

        async def m(pose):
            return (await pg.evaluate("([p,zj,za,lg])=>window.__medeRapido([p],0,0,zj,za,lg)",
                                      [pose, 0.0, -9.0, LARG]))[0]

        print(f"{'h':>4s} {'tanH':>7s} {'larg%':>6s} {'ay':>6s} {'gap':>5s} {'span':>5s} {'topo':>5s} {'base':>5s}  boxes")
        for h in (9.2, 9.8, 10.4, 11.0, 11.6):
            for tan in (0.2465, 0.2520):
                fov = 2 * math.atan(tan / (W / H)) * 180 / math.pi
                az, ax = -4.5 + 1.6, 1.4
                ay = h - 0.3895 * (22 - az)          # chute inicial: mesmo pitch de hoje
                melhor = None
                for _ in range(4):                   # centraliza: topo == base
                    pose = {"nome": "x", "pos": [1.0, h, 22.0], "alvo": [ax, ay, az], "fov": round(fov, 3)}
                    r = await m(pose)
                    bj, ba = r["caixaJog"], r["caixaAdv"]
                    topo, base = ba[1], HUD_BASE - bj[3]
                    span, gap = bj[3] - ba[1], r["gapTetoPx"]
                    melhor = (pose, r, span, gap, topo, base, bj, ba)
                    erro = topo - base                    # >0: sobra mais em cima -> descer o quadro
                    if abs(erro) <= 4:
                        break
                    ay += erro / 100.0                    # ~100 px por 1,0 de ay (medido)
                pose, r, span, gap, topo, base, bj, ba = melhor
                print(f"{h:4.1f} {tan:7.4f} {r['carroJogadorPct']:6.1f} {ay:6.2f} {gap:5d} {span:5d} "
                      f"{topo:5.0f} {base:5.0f}  {bj}/{ba}")
        await b.close()

asyncio.run(main())
