#!/usr/bin/env python3
"""diag_carro.py — por que o carro não entra/aparece? Captura console + estado do modelo."""
import json
import sys
from playwright.sync_api import sync_playwright

CARRO = sys.argv[1] if len(sys.argv) > 1 else "ferrari"

with sync_playwright() as p:
    nav = p.chromium.launch()
    page = nav.new_page(viewport={"width": 1280, "height": 720})
    msgs = []
    page.on("console", lambda m: msgs.append(f"{m.type}: {m.text[:200]}"))
    page.on("pageerror", lambda e: msgs.append("PAGEERROR: " + str(e)[:300]))
    page.goto("https://bancada.listerfy.com.br/", wait_until="domcontentloaded")
    page.wait_for_selector(".hb-bt", timeout=15000)
    page.evaluate("() => { window.Jogo.carrega(); }")
    for _ in range(60):
        if page.evaluate("() => !!window.__jogo"):
            break
        page.wait_for_timeout(500)
    page.evaluate("(id) => { window.__jogo.escolhe(id); }", CARRO)
    page.wait_for_timeout(6000)
    info = page.evaluate("""() => {
      var out = {vitrine: window.__vitrine, grupos: []};
      if (window.__cena) window.__cena.children.forEach(function (g) {
        if (!g.isGroup || !g.children.length) return;
        var b = new THREE.Box3().setFromObject(g);
        out.grupos.push({filhos: g.children.length,
          pos: g.position.toArray().map(function(v){return +v.toFixed(2);}),
          min: b.min.toArray().map(function(v){return +v.toFixed(2);}),
          max: b.max.toArray().map(function(v){return +v.toFixed(2);})});
      });
      return out;
    }""")
    print(json.dumps({"carro": CARRO, "info": info, "console": msgs[-14:]}, ensure_ascii=False, indent=1))
    nav.close()
