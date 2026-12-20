#!/usr/bin/env python3
"""regente_mede.py — a MEDIDA da minha parte do trator (C2), em pedaços separados.

  python3 qa/regente_mede.py garagem   -> caminho do dono até o 3D, lê __expo3d, print
  python3 qa/regente_mede.py corrida   -> larga e lê __expo3d em largada/corrida, print

Cada pedaço é um navegador novo: se um cair, o outro número não se perde.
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


def area_portao(e3):
    """A conta do portão (portao_mede.py, C2), refeita aqui para conferir o número."""
    if not e3 or not e3.get("dist") or not e3.get("fov"):
        return None
    fovv = math.radians(e3["fov"])
    d = e3["dist"]
    fv = 1.2 / (2 * d * math.tan(fovv / 2))
    fh = (e3.get("comp") or 4.53) / (2 * d * math.tan(fovv / 2) * (VW / VH))
    return round(100 * fv * fh, 1)


def abre(p):
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                               "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": VW, "height": VH})
    pg.on("pageerror", lambda e: ERROS.append(str(e)[:200]))
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(1400)
    pg.click("text=ENTRAR", timeout=8000)
    pg.wait_for_timeout(900)
    pg.click("text=Garagem", timeout=8000)
    pg.wait_for_timeout(900)
    return b, pg


ERROS = []


def garagem(p):
    r = {}
    b, pg = abre(p)
    t = time.time()
    pg.click("text=VER EM 3D", timeout=10000)
    for _ in range(40):
        if pg.evaluate("() => !!window.__renderer"):
            break
        pg.wait_for_timeout(250)
    r["boot3d_s"] = round(time.time() - t, 2)

    # leitura no MESMO ponto do portão: 5 s depois do 3D existir
    pg.wait_for_timeout(5000)
    e3 = pg.evaluate(E3)
    r["no_ponto_do_portao"] = {"estado": pg.evaluate(EST), "expo3d": e3, "area_portao": area_portao(e3)}
    r["render_5s"] = pg.evaluate("""() => window.__renderer ? {
        tri: window.__renderer.info.render.triangles, calls: window.__renderer.info.render.calls,
        frame: window.__renderer.info.render.frame } : null""")

    # quando o carro termina de entrar (só para saber o custo, não é o critério)
    t0 = time.time()
    pronto = None
    for _ in range(60):
        e3 = pg.evaluate(E3)
        if e3 and e3.get("carro"):
            pronto = round(time.time() - t0, 1)
            break
        pg.wait_for_timeout(500)
    pg.wait_for_timeout(1200)
    e3 = pg.evaluate(E3)
    r["carro_pronto_s_apos_5s"] = pronto
    r["garagem"] = {"estado": pg.evaluate(EST), "expo3d": e3, "area_portao": area_portao(e3)}

    # print: painéis fora, só o canvas do render
    try:
        pg.evaluate("""() => { ['garagem','hud','gar-preview'].forEach(id => {
            const e = document.getElementById(id); if (e) e.style.display = 'none'; }); }""")
        pg.wait_for_timeout(1500)
        arq = os.path.join(SAIDA, "carro_garagem_em_quadro.png")
        pg.screenshot(path=arq, clip={"x": 0, "y": 0, "width": VW, "height": VH}, timeout=60000)
        r["print"] = arq
    except Exception as e:
        r["print"] = "falhou: " + type(e).__name__ + " " + str(e)[:80]
    r["erros"] = ERROS[:5]
    b.close()
    return r


def corrida(p):
    r = {}
    b, pg = abre(p)
    pg.click("text=VER EM 3D", timeout=10000)
    for _ in range(40):
        if pg.evaluate("() => !!window.__renderer"):
            break
        pg.wait_for_timeout(250)
    for _ in range(60):                      # o carro precisa estar em cena
        if (pg.evaluate(E3) or {}).get("carro"):
            break
        pg.wait_for_timeout(500)
    carro = pg.evaluate("() => window.__jogo.sistemas().carro")
    r["carro"] = carro
    pg.evaluate("(id) => window.__jogo.escolhe(id)", carro)
    pg.wait_for_timeout(3000)
    pg.evaluate("() => window.__jogo.gas(true)")
    amostras = []
    for i in range(14):
        pg.wait_for_timeout(1400)
        try:
            e3 = pg.evaluate(E3)
            est = pg.evaluate(EST)
        except Exception as e:
            r["caiu_no_meio"] = type(e).__name__ + " na amostra " + str(i)
            break
        amostras.append({"i": i, "estado": est, "area_portao": area_portao(e3), "expo3d": e3})
    ok = [a for a in amostras if a["estado"] in ("largada", "corrida", "fim") and a["area_portao"]]
    r["amostras"] = amostras
    r["corrida"] = {
        "n": len(ok),
        "area_min": min([a["area_portao"] for a in ok]) if ok else None,
        "area_max": max([a["area_portao"] for a in ok]) if ok else None,
        "exemplo": ok[0]["expo3d"] if ok else None
    }
    try:
        pg.screenshot(path=os.path.join(SAIDA, "carro_corrida_em_quadro.png"), timeout=60000)
        r["print"] = os.path.join(SAIDA, "carro_corrida_em_quadro.png")
    except Exception as e:
        r["print"] = "falhou: " + type(e).__name__
    r["erros"] = ERROS[:5]
    b.close()
    return r


if __name__ == "__main__":
    quem = sys.argv[1] if len(sys.argv) > 1 else "garagem"
    os.makedirs(SAIDA, exist_ok=True)
    with sync_playwright() as p:
        r = garagem(p) if quem == "garagem" else corrida(p)
    print(json.dumps(r, ensure_ascii=False, indent=1))
    arq = os.path.join(SAIDA, "medida_%s.json" % quem)
    json.dump(r, open(arq, "w"), ensure_ascii=False, indent=1)
