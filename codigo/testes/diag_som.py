#!/usr/bin/env python3
"""diag_som.py — o som liga no desktop? Mede o estado do AudioContext e do worklet."""
import json
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    nav = p.chromium.launch(args=["--autoplay-policy=user-gesture-required"])
    page = nav.new_page(viewport={"width": 1280, "height": 720})
    msgs = []
    page.on("console", lambda m: msgs.append(f"{m.type}: {m.text[:160]}"))
    page.goto("https://bancada.listerfy.com.br/", wait_until="domcontentloaded")
    page.wait_for_selector(".hb-bt", timeout=15000)
    page.evaluate("() => { window.Jogo.carrega(); }")
    for _ in range(60):
        if page.evaluate("() => !!window.__jogo"):
            break
        page.wait_for_timeout(500)
    page.evaluate("() => { window.__jogo.escolhe('ferrari'); }")
    for _ in range(40):
        if page.evaluate("() => window.__jogo.estado().estado === 'corrida'"):
            break
        page.wait_for_timeout(150)
    page.keyboard.down("Space")
    page.wait_for_timeout(2500)
    st = page.evaluate("() => { var s = window.__jogo.estado(); return {som: s.som, kmh: +(s.carro.v*3.6).toFixed(0)}; }")
    page.keyboard.up("Space")
    print(json.dumps(st, ensure_ascii=False, indent=1))
    print("console:", [m for m in msgs if "som" in m.lower() or "audio" in m.lower() or "worklet" in m.lower()][-6:])
    nav.close()
