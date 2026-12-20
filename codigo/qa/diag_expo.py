#!/usr/bin/env python3
"""diag_expo.py — POR QUE __expo3d == null?

Entra no jogo como o portão entra (ENTRAR -> Garagem -> VER EM 3D), e a cada passo
imprime o que o jogo diz de si mesmo: estado, Expo aberto, câmera, __expo3d.
Sem opinião: só o que o navegador devolve.
"""
import json
import sys
import time

URL = sys.argv[1] if len(sys.argv) > 1 else "https://bancada.listerfy.com.br/"

from playwright.sync_api import sync_playwright

PROBE = """() => {
  const j = window.__jogo;
  const r = { renderer: !!window.__renderer, etapa: window.__bootEtapa || null,
              vitrine: window.__vitrine || null,
              expo3d: window.__expo3d || null };
  try { r.estado = j ? j.estado().estado : 'sem __jogo'; } catch(e) { r.estado = 'erro: '+e.message; }
  try { r.cam = j ? j.estado().camera : null; } catch(e) {}
  try { r.expo = j ? j.expo() : null; } catch(e) { r.expo = 'erro: '+e.message; }
  return r;
}"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": 1280, "height": 800})
    logs, erros = [], []
    pg.on("console", lambda m: logs.append("%s %s" % (m.type, m.text[:180])))
    pg.on("pageerror", lambda e: erros.append(str(e)[:300]))

    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(1400)
    print("apos carregar:", json.dumps(pg.evaluate(PROBE), ensure_ascii=False))

    pg.click("text=ENTRAR", timeout=8000)
    pg.wait_for_timeout(900)
    print("apos ENTRAR:", json.dumps(pg.evaluate(PROBE), ensure_ascii=False))

    pg.click("text=Garagem", timeout=8000)
    pg.wait_for_timeout(900)
    print("apos Garagem:", json.dumps(pg.evaluate(PROBE), ensure_ascii=False))

    n3d = pg.locator("text=VER EM 3D").count()
    print("botoes 'VER EM 3D' na tela:", n3d)
    pg.click("text=VER EM 3D", timeout=10000)
    for i in range(6):
        pg.wait_for_timeout(1000)
        print("t+%ds apos VER EM 3D:" % (i + 1), json.dumps(pg.evaluate(PROBE), ensure_ascii=False))

    print("\n-- console (filtrado) --")
    for l in logs[-25:]:
        print(" ", l)
    print("\n-- pageerror --")
    for e in erros[:8]:
        print(" ", e)
    b.close()
