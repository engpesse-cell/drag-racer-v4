"""Acha o retangulo preto grande que aparece na tela do rival."""
import json, os
from playwright.sync_api import sync_playwright

URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/antigo.html")

with sync_playwright() as pw:
    br = pw.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
    ctx = br.new_context(viewport={"width": 1280, "height": 720})
    p = ctx.new_page()
    p.on("pageerror", lambda e: print("ERRO:", str(e)[:200]))
    p.goto(URL, wait_until="domcontentloaded", timeout=60000)
    p.wait_for_timeout(8000)
    p.click("text=MODO MOTO")
    p.wait_for_timeout(5000)
    # DOM: elementos grandes e escuros
    dom = p.evaluate("""() => {
      const out = [];
      document.querySelectorAll('body *').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width > 300 && r.height > 150) {
          const cs = getComputedStyle(el);
          const bg = cs.backgroundColor || '';
          const m = bg.match(/rgba?\\(([^)]+)\\)/);
          let escuro = false;
          if (m) { const v = m[1].split(',').map(Number); escuro = v.slice(0,3).every(x => x < 40); }
          out.push({tag: el.tagName, id: el.id, cls: (el.className||'').toString().slice(0,40),
                    w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y),
                    bg: bg, escuro: escuro});
        }
      });
      return out;
    }""")
    print("== DOM grande ==")
    for d in dom:
        print(d)

    # cena 3D: meshes grandes ou planos
    cena = p.evaluate("""() => {
      const out = [];
      const s = (window.MOTO4 && window.MOTO4.cena) ? window.MOTO4.cena() : null;
      if (!s) return {erro: 'sem cena'};
      s.traverse(o => {
        if (!o.isMesh) return;
        const g = o.geometry, mat = o.material || {};
        const tipo = g && g.type;
        if (tipo !== 'PlaneGeometry' && tipo !== 'SphereGeometry') return;
        const px = o.getWorldPosition(new window.THREE.Vector3());
        const cor = mat.color ? mat.color.getHexString() : '?';
        out.push({tipo, cor, vis: o.visible, pos: [Math.round(px.x), Math.round(px.y), Math.round(px.z)],
                  esc: [o.scale.x, o.scale.y, o.scale.z].map(v => +v.toFixed(2))});
      });
      return out;
    }""")
    print("== planos/esferas na cena ==")
    print(json.dumps(cena, indent=1)[:2000])

    # liga um rival fantasma e tira print
    p.evaluate("() => window.MOTO4.setRival({dist: 120, kmh: 60})")
    p.wait_for_timeout(1500)
    p.screenshot(path="/tmp/probe_rival.png")
    print("print /tmp/probe_rival.png")
    br.close()
