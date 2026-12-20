#!/usr/bin/env python3
"""foto_corrida.py — escolhe o carro, segura o acelerador e tira print em movimento."""
import sys
from playwright.sync_api import sync_playwright

CARRO = sys.argv[1] if len(sys.argv) > 1 else "ferrari"
SAIDA = sys.argv[2] if len(sys.argv) > 2 else f"/root/arrancada/fotos/{CARRO}_corrida.png"

with sync_playwright() as p:
    nav = p.chromium.launch()
    page = nav.new_page(viewport={"width": 1280, "height": 720})
    page.goto("https://bancada.listerfy.com.br/", wait_until="domcontentloaded")
    page.wait_for_selector(".hb-bt", timeout=15000)
    page.evaluate("() => { window.Jogo.carrega(); }")
    for _ in range(60):
        if page.evaluate("() => !!window.__jogo"):
            break
        page.wait_for_timeout(500)
    page.evaluate("(id) => { window.__jogo.escolhe(id); }", CARRO)
    for _ in range(60):
        s = page.evaluate("() => { var j=window.__jogo; return j?j.estado().estado:null; }")
        if s == "corrida":
            break
        page.wait_for_timeout(150)
    page.mouse.move(640, 400)
    page.mouse.down()
    page.wait_for_timeout(2200)
    page.screenshot(path=SAIDA)
    est = page.evaluate("() => { var j=window.__jogo; var e=j.estado(); return {kmh:+(e.carro.v*3.6).toFixed(0), g:e.carro.marcha, x:+e.carro.x.toFixed(0)}; }")
    print({"carro": CARRO, "foto": SAIDA, **est})
    page.mouse.up()
    nav.close()
