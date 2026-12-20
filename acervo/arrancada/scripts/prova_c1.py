#!/usr/bin/env python3
"""prova_c1.py — prova visual e de legibilidade do C1 (Rota 66).

1) __tela(x): quantas peças de cada tipo caem NO QUADRO e o tamanho em px da mais próxima.
2) print do framebuffer com C1 ligado e desligado no MESMO quadro -> difere os pixels:
   mede quanto do frame é Rota 66 de verdade e onde ele cai.
"""
import base64
import io
import json

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/_qa_c1.html?f=cenario.js"
SAIDA = "/root/arrancada/conhecimento"
PONTOS = (("largada", -25), ("corrida_402", 402), ("livre_2000", 2000))


def img(pg):
    d = pg.evaluate("() => window.__png()")
    return Image.open(io.BytesIO(base64.b64decode(d.split(",", 1)[1]))).convert("RGB")


with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": 1400, "height": 1000})
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_function("() => window.__pronto === true || window.__erro", timeout=90000)
    r, diffs = {}, {}
    for nome, x in PONTOS:
        pg.evaluate("() => window.__c1(true)")
        r[nome] = pg.evaluate("(x) => window.__tela(x)", x)
        pg.evaluate("() => window.__c1(true)")
        pg.evaluate("(x) => window.__medir(x)", x)
        a = img(pg)
        pg.evaluate("() => window.__c1(false)")
        pg.evaluate("(x) => window.__medir(x)", x)
        bb = img(pg)
        a.save("%s/c1-on-%s.png" % (SAIDA, nome))
        bb.save("%s/c1-off-%s.png" % (SAIDA, nome))
        d = ImageChops.difference(a, bb).convert("L")
        mud = sum(d.histogram()[6:])
        diffs[nome] = {"px_mudados": mud, "pct_do_quadro": round(100.0 * mud / (a.width * a.height), 2),
                       "quadro_px": [a.width, a.height], "caixa_px": d.getbbox()}
    print(json.dumps({"tela": r, "diferenca_c1_on_off": diffs}, ensure_ascii=False, indent=1))
    b.close()
