#!/usr/bin/env python3
"""Sonda: no celular (390x844), o cartao de PAUSA cabe na tela e o botao GARAGEM
recebe o clique? Mede retangulos e quem esta no ponto. Nao conserta nada."""
import time, json
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8933/_arrancada_lab/index.html"
W, H = 390, 844

with sync_playwright() as pw:
    nav = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader",
                                   "--enable-unsafe-swiftshader", "--mute-audio"])
    pg = nav.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
    pg.add_init_script("localStorage.setItem('arrancada.cfg.v1', JSON.stringify({som:false,qualidade:'baixo'}));")
    pg.goto(BASE, wait_until="load", timeout=90000)
    t0 = time.time()
    while time.time() - t0 < 90:
        try:
            if pg.evaluate("() => window.HUD && document.getElementById('garagem').classList.contains('on')"):
                break
        except Exception:
            pass
        time.sleep(0.2)
    print("boot %.1fs" % (time.time() - t0))
    pg.mouse.click(*[W / 2, H / 2])
    time.sleep(1.0)
    pg.evaluate("() => window.HUD.menu.fecha()")
    time.sleep(0.5)
    pg.mouse.click(195, 700)   # card da garagem
    time.sleep(1.5)
    print("hud on:", pg.evaluate("() => document.getElementById('hud').classList.contains('on')"))
    pg.keyboard.press("Escape")
    time.sleep(0.8)
    print("pausa aberta:", pg.evaluate("() => document.getElementById('pausa').classList.contains('on')"))
    info = pg.evaluate("""() => {
      const q = s => { const e = document.querySelector(s); if(!e) return null;
        const r = e.getBoundingClientRect(); const st = getComputedStyle(e);
        const cx = r.x + r.width/2, cy = r.y + r.height/2;
        const alvo = document.elementFromPoint(cx, cy);
        return {sel:s, x:+r.x.toFixed(1), y:+r.y.toFixed(1), w:+r.width.toFixed(1), h:+r.height.toFixed(1),
                vw: innerWidth, vh: innerHeight, display: st.display, vis: st.visibility,
                dentro: !!alvo && (alvo===e || e.contains(alvo)),
                quem: alvo ? (alvo.id || alvo.className || alvo.tagName) : null,
                scrollH: e.scrollHeight, clientH: e.clientHeight, scrollTop: e.scrollTop };
      };
      return { card: q('.pausa-card'), cont: q('#pausa-cont'), gar: q('#pausa-gar'),
               tela: q('#pausa') };
    }""")
    print(json.dumps(info, indent=1, ensure_ascii=False))
    pg.screenshot(path="/root/arrancada/testes/shots/sonda-pausa-mobile.png", timeout=60000)
    nav.close()
