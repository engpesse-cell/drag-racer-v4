#!/usr/bin/env python3
"""regente_mede_enquadramento.py — a MEDIDA da minha parte do trator.

C2 pede: `window.__expo3d` com números reais e área do carro >= 5% do quadro na
GARAGEM e na CORRIDA. Este script faz o caminho do dono e lê o número no mesmo
instante em que o portão lê, depois entra na corrida e lê de novo. Também salva
o print do carro em quadro (canvas sem os painéis da interface por cima).
"""
import json
import math
import os
import sys
import time

URL = "https://bancada.listerfy.com.br/"
SAIDA = "/root/arrancada/conhecimento/portao"
VW, VH = 1280, 800
from playwright.sync_api import sync_playwright

E3 = "() => window.__expo3d || null"
EST = "() => { try { return window.__jogo.estado().estado; } catch(e) { return 'sem jogo'; } }"


def area_do_portao(e3):
    """A conta do portão (portao_mede.py, C2) — recalculada aqui para conferir."""
    if not e3 or not e3.get("dist") or not e3.get("fov"):
        return None
    fovv = math.radians(e3["fov"])
    d = e3["dist"]
    frac_v = 1.2 / (2 * d * math.tan(fovv / 2))
    frac_h = (e3.get("comp") or 4.53) / (2 * d * math.tan(fovv / 2) * (VW / VH))
    return round(100 * frac_v * frac_h, 1)


def main():
    r = {"quando": time.strftime("%Y-%m-%dT%H:%M:%S"), "passos": []}
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                    "--disable-dev-shm-usage"])
        pg = b.new_page(viewport={"width": VW, "height": VH})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))

        pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        pg.wait_for_timeout(1400)
        pg.click("text=ENTRAR", timeout=8000)
        pg.wait_for_timeout(900)
        pg.click("text=Garagem", timeout=8000)
        pg.wait_for_timeout(900)

        t = time.time()
        pg.click("text=VER EM 3D", timeout=10000)
        for _ in range(40):
            if pg.evaluate("() => !!window.__renderer"):
                break
            pg.wait_for_timeout(250)
        r["boot3d_s"] = round(time.time() - t, 2)

        # ---- leitura no MESMO ponto do portão: 5 s depois do boot
        esperou = 0
        while esperou < 5000:
            pg.wait_for_timeout(500); esperou += 500
        e3 = pg.evaluate(E3)
        r["garagem"] = {"estado": pg.evaluate(EST), "expo3d": e3, "area_portao": area_do_portao(e3)}
        r["garagem"]["render"] = pg.evaluate("""() => window.__renderer ? {
            tri: window.__renderer.info.render.triangles,
            calls: window.__renderer.info.render.calls,
            frame: window.__renderer.info.render.frame } : null""")

        # espera o carro terminar de entrar (o portão mede 5 s; aqui só para saber)
        for _ in range(30):
            if (pg.evaluate(E3) or {}).get("carro"):
                break
            pg.wait_for_timeout(500)
        pg.wait_for_timeout(600)
        e3 = pg.evaluate(E3)
        r["garagem_pronta"] = {"expo3d": e3, "area_portao": area_do_portao(e3)}

        # ---- PRINT do carro em quadro (painéis fora, só o canvas do render)
        pg.evaluate("""() => { ['garagem','hud'].forEach(id => {
            const e = document.getElementById(id); if (e) e.style.display = 'none'; }); }""")
        pg.wait_for_timeout(900)
        os.makedirs(SAIDA, exist_ok=True)
        arq = os.path.join(SAIDA, "carro_garagem_em_quadro.png")
        try:
            pg.screenshot(path=arq, clip={"x": 0, "y": 0, "width": VW, "height": VH}, timeout=45000)
            r["print_garagem"] = arq
        except Exception as e:
            r["print_garagem"] = "falhou: " + type(e).__name__

        # ---- CORRIDA: escolhe o carro e larga
        carro = pg.evaluate("() => (window.__jogo.sistemas().carro) || null")
        r["carro"] = carro
        pg.evaluate("(id) => window.__jogo.escolhe(id)", carro)
        pg.wait_for_timeout(2500)
        pg.evaluate("() => window.__jogo.gas(true)")
        med = []
        for i in range(12):
            pg.wait_for_timeout(1200)
            e3 = pg.evaluate(E3)
            med.append({"t": i, "estado": pg.evaluate(EST), "expo3d": e3,
                        "area_portao": area_do_portao(e3)})
        corrida = [m for m in med if m["estado"] in ("corrida", "largada", "fim") and m["area_portao"]]
        r["corrida"] = {"amostras": len(corrida),
                        "area_min": min([m["area_portao"] for m in corrida]) if corrida else None,
                        "area_med": sorted([m["area_portao"] for m in corrida])[len(corrida) // 2] if corrida else None,
                        "area_max": max([m["area_portao"] for m in corrida]) if corrida else None,
                        "exemplo": (corrida[0]["expo3d"] if corrida else None),
                        "estados": sorted(set(m["estado"] for m in med))}
        try:
            pg.screenshot(path=os.path.join(SAIDA, "carro_corrida_em_quadro.png"), timeout=45000)
            r["print_corrida"] = os.path.join(SAIDA, "carro_corrida_em_quadro.png")
        except Exception as e:
            r["print_corrida"] = "falhou: " + type(e).__name__
        r["erros_pagina"] = erros[:6]
        b.close()

    print(json.dumps(r, ensure_ascii=False, indent=1))
    with open(os.path.join(SAIDA, "enquadramento.json"), "w") as f:
        json.dump(r, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
