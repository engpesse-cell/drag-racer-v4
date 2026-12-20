import asyncio, math
from playwright.async_api import async_playwright

H_CAM, Z_CAM, PITCH = 9.2, 22.0, 0.3895
HUD_TOPO, HUD_BASE = 0.124 * 720, 0.70 * 720   # 89,3 / 504 px em 720


def pose_para(za, tan_h, larg=4.6):
    fov = 2 * math.atan(tan_h / (1280 / 720)) * 180 / math.pi
    meio = za / 2
    az = meio + 1.6
    ay = H_CAM - PITCH * (Z_CAM - az)
    return {"nome": f"za{za}_tan{tan_h}", "pos": [1.0, H_CAM, Z_CAM],
            "alvo": [1.4, ay, az], "fov": round(fov, 3)}, za


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto("http://127.0.0.1:8899/lab-camera.html?za=-9&larg=4.6")
        await pg.wait_for_function("window.__pronto===true", timeout=180000)

        async def mede(pose, za):
            return (await pg.evaluate("([p,zj,za,lg])=>window.__medeRapido([p],0,0,zj,za,lg)",
                                      [pose, 0.0, za, 4.6]))[0]

        print("=== 1) VAO (set do Diretor de Arte) — h=9,2 z=22 pitch 0,3895 tanH 0,2341 ===")
        print(f"{'vao':>4s} {'gap':>5s} {'span':>5s} {'tetoRival':>10s} {'rodasJog':>9s} {'larg%':>6s}  boxJ / boxA")
        for za in (-9.0, -10.0, -11.0, -12.0, -14.0):
            pose, _ = pose_para(za, 0.2341)
            m = await mede(pose, za)
            bj, ba = m["caixaJog"], m["caixaAdv"]
            print(f"{abs(za):4.0f} {m['gapTetoPx']:5d} {bj[3] - ba[1]:5d} {ba[1]:10d} {bj[3]:9d} "
                  f"{m['carroJogadorPct']:6.1f}  {bj} / {ba}")

        print("\n=== 2) LENTE (largura do carro) — vao 9 ===")
        print(f"{'tanH':>7s} {'larg%':>6s} {'gap':>5s} {'span':>5s} {'tetoRival':>10s} {'rodasJog':>9s} {'folgaTopo':>10s} {'folgaBase':>10s}")
        for tan in (0.2341, 0.2400, 0.2465, 0.2520, 0.2600):
            pose, _ = pose_para(-9.0, tan)
            m = await mede(pose, -9.0)
            bj, ba = m["caixaJog"], m["caixaAdv"]
            print(f"{tan:7.4f} {m['carroJogadorPct']:6.1f} {m['gapTetoPx']:5d} {bj[3] - ba[1]:5d} {ba[1]:10d} {bj[3]:9d} "
                  f"{ba[1]:10.0f} {HUD_BASE - bj[3]:10.0f}")
        await b.close()

asyncio.run(main())
