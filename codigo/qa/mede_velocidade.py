#!/usr/bin/env python3
"""mede_velocidade.py — quanto do 'sentido de velocidade' o build no ar JÁ entrega.

Fluxo atual do hub: ENTRAR -> PISTA -> LARGAR, segura ESPACO, amostra a camera.
Mede: fov (abre com a velocidade?), tremor (deslocamento quadro a quadro), velocidade.
"""
import asyncio, sys, json
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "https://bancada.listerfy.com.br/"
OUT = "/tmp/vel_meio.png"

JS = """() => {
  const c = window.__camera;
  if (!c) return null;
  const p = c.position, q = c.quaternion;
  return {fov: c.fov, x: p.x, y: p.y, z: p.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w};
}"""

JS_TXT = """() => (document.body.innerText.replace(/\\s+/g,' ')).slice(0,400)"""


async def clica_txt(pg, txt, tempo=1500):
    ok = await pg.evaluate("""(t) => { const b=[...document.querySelectorAll('button')]
        .find(x=>new RegExp(t,'i').test(x.textContent)); if(b){b.click();return true} return false }""", txt)
    await pg.wait_for_timeout(tempo)
    return ok


async def main():
    erros, amostras = [], []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        pg.on("pageerror", lambda e: erros.append(str(e)))
        await pg.goto(URL, wait_until="load", timeout=60000)
        await pg.wait_for_timeout(6000)
        print("entrar:", await clica_txt(pg, "^ENTRAR", 2500))
        print("pista :", await clica_txt(pg, "^PISTA", 2500))
        print("largar:", await clica_txt(pg, "LARGAR", 3000))
        await pg.keyboard.down("Space")
        for i in range(70):
            await pg.wait_for_timeout(100)
            d = await pg.evaluate(JS)
            if d:
                amostras.append(d)
            if i == 35:
                await pg.screenshot(path=OUT)
        await pg.keyboard.up("Space")
        txt = await pg.evaluate(JS_TXT)
        await b.close()

    print("erros:", erros[:3])
    if not amostras:
        print("SEM AMOSTRA — window.__camera nao existe")
        print("tela:", txt)
        return
    fovs = [a["fov"] for a in amostras]
    trem = [((a["x"] - c["x"]) ** 2 + (a["y"] - c["y"]) ** 2 + (a["z"] - c["z"]) ** 2) ** 0.5
            for a, c in zip(amostras, amostras[1:])]
    trem_s = sorted(trem)
    print(json.dumps({
        "amostras": len(amostras),
        "fov_min": round(min(fovs), 2), "fov_max": round(max(fovs), 2), "fov_var": round(max(fovs) - min(fovs), 2),
        "tremor_mediana_m": round(trem_s[len(trem_s)//2], 4),
        "tremor_p90_m": round(trem_s[int(len(trem_s)*0.9)], 4),
        "tela": txt[:300],
    }, ensure_ascii=False))

asyncio.run(main())
