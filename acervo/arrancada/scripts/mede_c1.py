#!/usr/bin/env python3
"""mede_c1.py — mede draw calls/triângulos do mundo C1 num canvas WebGL real.

Uso: python3 mede_c1.py [arquivo_de_cenario]  (default: cenario.js)
Imprime JSON com a medição em x=-30 (largada), 402 m e 2000 m (rua livre).
"""
import json, sys
from playwright.sync_api import sync_playwright

ARQ = sys.argv[1] if len(sys.argv) > 1 else "cenario.js"
URL = "https://bancada.listerfy.com.br/_qa_c1.html?f=" + ARQ

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": 900, "height": 900})
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_function("() => window.__pronto === true || window.__erro", timeout=90000)
    if pg.evaluate("() => window.__erro"):
        print(json.dumps({"erro": pg.evaluate("() => window.__erro"), "log": pg.inner_text('#log')[-900:]}, ensure_ascii=False))
        sys.exit(2)
    out = {"arquivo": ARQ}
    out["largada_-30"] = pg.evaluate("() => window.__medir(-30)")
    out["corrida_402"] = pg.evaluate("() => window.__medir(402)")
    out["livre_1000"] = pg.evaluate("() => window.__medir(1000)")
    out["livre_2000"] = pg.evaluate("() => window.__medir(2000)")
    out["inventario"] = pg.evaluate("() => window.__inventario()")
    # prova de que a pista muda GEOMETRIA: mesmo ponto, presets diferentes
    out["pista_aeroporto_402"] = pg.evaluate("() => { window.__medir(402); return window.__pista('aeroporto').medido; }")
    out["pista_rota66_402"] = pg.evaluate("() => { window.__medir(402); return window.__pista('rota66').medido; }")
    out["erros"] = erros[:5]
    # prints para conferir a olho (a marca tem de estar LEGÍVEL, não só existir)
    for nome, x in (("print_largada", -25), ("print_402", 402), ("print_livre_2000", 2000)):
        pg.evaluate("(x) => window.__medir(x)", x)
        pg.screenshot(path="/root/arrancada/conhecimento/c1-%s.png" % nome, clip={"x": 0, "y": 0, "width": 660, "height": 380})
    print(json.dumps(out, ensure_ascii=False, indent=1))
    b.close()
