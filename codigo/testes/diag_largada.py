#!/usr/bin/env python3
"""diag_largada.py — por que a corrida termina sozinha? amostra estado e rival."""
import json
from playwright.sync_api import sync_playwright

IPHONE = dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
              user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")

with sync_playwright() as p:
    nav = p.chromium.launch()
    ctx = nav.new_context(**IPHONE)
    page = ctx.new_page()
    page.goto("https://bancada.listerfy.com.br/", wait_until="domcontentloaded")
    page.wait_for_selector(".hb-bt", timeout=15000)
    page.evaluate("() => { window.Jogo.carrega(); }")
    for _ in range(60):
        if page.evaluate("() => !!window.__jogo"):
            break
        page.wait_for_timeout(500)
    page.evaluate("() => { window.__jogo.escolhe('bmw'); }")
    out = []
    for i in range(30):
        s = page.evaluate("() => { var j=window.__jogo; if(!j) return null; var e=j.estado(); return {t:+e.tempo.toFixed(2), e:e.estado, x:+e.carro.x.toFixed(1), rx:+(e.rival?e.rival.x:0).toFixed(1), rv:+(e.rival?e.rival.v:0).toFixed(1), arv:e.arvore?e.arvore.fase:null}; }")
        out.append(s)
        if s and s["e"] == "fim":
            break
        page.wait_for_timeout(150)
    print(json.dumps(out, ensure_ascii=False))
    ctx.close()
    nav.close()
