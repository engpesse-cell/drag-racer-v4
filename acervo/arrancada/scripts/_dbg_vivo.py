#!/usr/bin/env python3
import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=busa&pista=rota66&auto=1&qac1=3"
logs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.on("console", lambda m: logs.append(m.type + ": " + m.text[:160]))
    pg.on("pageerror", lambda e: logs.append("pageerror: " + str(e)[:160]))
    pg.goto(URL, wait_until="load", timeout=90000)
    pg.wait_for_timeout(1200)
    pg.evaluate("() => { if (window.Jogo && Jogo.carrega) Jogo.carrega(); }")
    try:
        pg.wait_for_function("() => !!window.__jogo", timeout=90000)
    except Exception as e:
        logs.append("SEM __jogo: " + str(e)[:100])
    est = []
    for i in range(14):
        pg.wait_for_timeout(2000)
        try:
            e = pg.evaluate("() => { const e = window.__jogo && window.__jogo.estado(); return e ? {estado: e.estado, dist: e.dist, fps: e.fps, cam: e.camera, carro: e.carro && e.carro.x, v: e.carro && e.carro.v} : null; }")
        except Exception as ex:
            e = {"erro": str(ex)[:80]}
        e["cen"] = pg.evaluate("() => window.Cenario ? {on: Cenario.pecas().on, beira: Cenario.pecas().beira, auto: Cenario.auto()} : 'ausente'")
        e["t"] = i * 2
        est.append(e)
    b.close()
print(json.dumps({"est": est, "logs": logs[:40]}, indent=1, ensure_ascii=False))
