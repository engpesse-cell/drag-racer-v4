#!/usr/bin/env python3
"""mede_rota66_standalone.py — a pista /rota66/ (15/11) todavía roda?
Abre, espera, tira print e lê o que der do renderer."""
import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/rota66/"

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": 1200, "height": 700})
    erros, logs = [], []
    pg.on("pageerror", lambda e: erros.append(str(e)[:220]))
    pg.on("console", lambda m: logs.append(m.type + ": " + m.text[:160]))
    pg.goto(URL, wait_until="load", timeout=60000)
    pg.wait_for_timeout(9000)
    dados = pg.evaluate("""() => {
      const out = { titulo: document.title, canvas: document.querySelectorAll('canvas').length };
      const cand = ['__renderer','RENDERER','renderer','__r','RODA','roda','AMB','ambientes'];
      out.globais = cand.filter(k => window[k] !== undefined);
      const r = window.__renderer || window.RENDERER || window.renderer;
      if (r && r.info) out.info = { calls: r.info.render.calls, tri: r.info.render.triangles };
      if (r && r.domElement) out.canvas_px = [r.domElement.width, r.domElement.height];
      out.texto = (document.body.innerText || '').slice(0, 400).replace(/\\n+/g, ' | ');
      return out;
    }""")
    print(json.dumps(dados, ensure_ascii=False, indent=1))
    print("erros:", json.dumps(erros[:6], ensure_ascii=False))
    print("console:", json.dumps(logs[-8:], ensure_ascii=False))
    pg.screenshot(path="/root/arrancada/conhecimento/rota66-standalone.png")
    b.close()
