#!/usr/bin/env python3
"""diag_perfil.py — QUEM come 5-8 s a cada 2-3 quadros? Perfil de CPU via CDP."""
import collections
import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": 1280, "height": 800})
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(1500)
    pg.click("#hub [data-tela='login'] .hb-bt")
    pg.wait_for_timeout(400)
    pg.click("#hub [data-tela='menu'] .hb-bt:has-text('Garagem')")
    pg.wait_for_timeout(400)
    pg.evaluate("() => document.querySelector('#hub [data-tela=\"garagem\"] .hb-card .hb-bt-mini').click()")
    for _ in range(120):
        if pg.evaluate("() => window.__expo3d && window.__expo3d.carro"):
            break
        pg.wait_for_timeout(500)
    pg.wait_for_timeout(1500)

    cdp = pg.context.new_cdp_session(pg)
    cdp.send("Profiler.enable")
    cdp.send("Profiler.setSamplingInterval", {"interval": 1000})
    cdp.send("Profiler.start")
    pg.wait_for_timeout(20000)
    prof = cdp.send("Profiler.stop")["profile"]

    nos = {n["id"]: n for n in prof["nodes"]}
    self_t = collections.Counter()
    total = 0
    # timeDeltas[i] é o tempo antes da amostra i (em µs)
    for i, s in enumerate(prof["samples"]):
        dt = prof["timeDeltas"][i] if i < len(prof["timeDeltas"]) else 0
        total += dt
        n = nos.get(s)
        if not n:
            continue
        cf = n["callFrame"]
        nome = (cf.get("functionName") or "(anon)") + " @ " + (cf.get("url") or "").split("/")[-1] + ":" + str(cf.get("lineNumber", -1))
        self_t[nome] += dt
    print("perfil de %.1fs de thread principal" % (total / 1e6))
    for nome, dt in self_t.most_common(18):
        print("  %6.0f ms  %5.1f%%  %s" % (dt / 1000, 100 * dt / total, nome))
    b.close()
