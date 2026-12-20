#!/usr/bin/env python3
"""miniaturas.py — gera a foto de estúdio de cada carro do jogo (uma por id).
Saída: /root/arrancada/fotos/mini-<id>.png  (usada no menu/garagem)"""
from playwright.sync_api import sync_playwright

IDS = ["ferrari", "corvette", "bmw", "ls", "2jz", "audi", "ej22b", "ej25"]
BASE = "https://bancada.listerfy.com.br/_arrancada/prancha-carros.html?carro="

with sync_playwright() as p:
    nav = p.chromium.launch()
    page = nav.new_page(viewport={"width": 900, "height": 520})
    feito = []
    for cid in IDS:
        page.goto(BASE + cid, wait_until="domcontentloaded")
        ok = False
        for _ in range(40):
            st = page.evaluate("() => window.__prancha || null")
            if st and st.get("pronto"):
                ok = True
                break
            page.wait_for_timeout(300)
        page.wait_for_timeout(600)
        saida = f"/root/arrancada/fotos/mini-{cid}.png"
        page.screenshot(path=saida)
        info = page.evaluate("() => window.__prancha || null") or {}
        feito.append({"id": cid, "pronto": ok, "tris": info.get("tris"), "medidas": info.get("medidas")})
    print(feito)
    nav.close()
