#!/usr/bin/env python3
"""Quem segura a thread no celular? Observa tarefas longas e mede o custo do HUD.desenha."""
import sys, time, json
sys.path.insert(0, "/root/arrancada/testes")
import teste_fluxo as T
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    nav = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader",
                                   "--enable-unsafe-swiftshader", "--mute-audio"])
    pg = nav.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=1)
    pg.add_init_script("""
      localStorage.setItem('arrancada.cfg.v1', JSON.stringify({som:false,qualidade:'baixo'}));
      window.__longas = [];
      new PerformanceObserver(l => l.getEntries().forEach(e =>
        window.__longas.push({t: Math.round(e.startTime), d: Math.round(e.duration)})))
        .observe({entryTypes: ['longtask']});
      window.__hudMs = [];
    """)
    pg.goto("http://127.0.0.1:8933/_arrancada_lab/index.html", wait_until="load", timeout=90000)
    T.espera_ate(pg, "() => window.HUD && document.getElementById('garagem').classList.contains('on')", timeout=90)
    # embrulha o desenho do HUD ANTES de largar
    pg.evaluate("""() => { const o = window.HUD.desenha; let pior = 0, soma = 0, n = 0;
        window.HUD.desenha = function () { const t0 = performance.now();
          const r = o.apply(this, arguments); const d = performance.now() - t0;
          if (d > pior) pior = d; soma += d; n++; window.__hudMs = {pior: Math.round(pior), media: +(soma/Math.max(1,n)).toFixed(2), n: n};
          return r; }; }""")
    T.clica(pg, "#bt-entrar")
    T.clica(pg, "#garagem .gar-card")
    T.espera_ate(pg, "() => document.getElementById('hud').classList.contains('on')", timeout=30)
    t0 = time.time()
    time.sleep(20)   # deixa a corrida correr pelo trecho que travou
    print("decorrido %.0fs" % (time.time() - t0), flush=True)
    pg.evaluate("() => window.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}))")
    time.sleep(0.5)
    print(json.dumps(pg.evaluate("""() => ({longas: (window.__longas||[]).slice(-12),
        hud: window.__hudMs, pausa: document.getElementById('pausa').classList.contains('on'),
        fps: window.__quadros|0, t: Math.round(performance.now())})"""), indent=1), flush=True)
    nav.close()
