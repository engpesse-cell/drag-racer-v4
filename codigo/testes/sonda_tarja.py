#!/usr/bin/env python3
"""SONDA DA TARJA LATERAL (Designer de Interface).

Mede, e nao opina: para cada viewport, compara o canvas com a janela.
- innerWidth/innerHeight/dpr
- getBoundingClientRect do canvas (o que o olho ve)
- canvas.width/height (o buffer de desenho)
- style inline vs computed (quem manda no tamanho)
- scrollWidth/scrollHeight (estouro)
- hud-topo / hud-base
Uso: python3 sonda_tarja.py [1440x900 390x844 ...]
"""
import sys
import time

sys.path.insert(0, "/root/arrancada/testes")
import qa_base  # noqa: E402

VIEWPORTS = []
for a in sys.argv[1:]:
    if "x" in a:
        w, h = a.split("x")
        VIEWPORTS.append((int(w), int(h)))
if not VIEWPORTS:
    VIEWPORTS = [(1440, 900), (390, 844)]

JS = """() => {
  const cv = document.getElementById('pista3d');
  const r = cv.getBoundingClientRect();
  const cs = getComputedStyle(cv);
  const topo = document.querySelector('.hud-topo');
  const base = document.querySelector('.hud-base');
  const rt = topo ? topo.getBoundingClientRect() : null;
  const rb = base ? base.getBoundingClientRect() : null;
  const hr = window.HUD && window.HUD.el.renderer;
  const cam = window.__jogo && window.__jogo.estado().camera;
  return {
    janela: [innerWidth, innerHeight],
    dpr: window.devicePixelRatio,
    docScroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    bodyScroll: [document.body.scrollWidth, document.body.scrollHeight],
    canvasRect: [r.x, r.y, r.width, r.height],
    canvasBuf: [cv.width, cv.height],
    canvasInline: [cv.style.width, cv.style.height],
    canvasComputed: [cs.width, cs.height],
    canvasRatio: hr ? hr.getPixelRatio() : null,
    hudTopo: rt ? [rt.x, rt.y, rt.width, Math.round(rt.height)] : null,
    hudBase: rb ? [rb.x, Math.round(rb.y), rb.width, Math.round(rb.height)] : null,
    camera: cam ? cam.nome || cam.take || String(cam) : null,
  };
}"""


def main():
    pw = qa_base.navegador()
    nav = qa_base.lanca(pw)
    for (w, h) in VIEWPORTS:
        ctx = nav.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
        pg = ctx.new_page()
        pg.add_init_script(
            "localStorage.setItem('arrancada.cfg.v1', JSON.stringify({som:false,qualidade:'alto'}));")
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)))
        pg.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
        pg.goto(qa_base.BASE, wait_until="load", timeout=90000)
        qa_base.espera(pg, "() => !!(window.__jogo && window.HUD)",
                       timeout=90000, desc="boot")
        pg.evaluate("() => window.__jogo.correr ? window.__jogo.correr(0) : null")
        time.sleep(0.5)
        m = pg.evaluate(JS)
        print(f"\n===== {w}x{h} =====")
        for k, v in m.items():
            print(f"  {k:15s} {v}")
        jw, jh = m["janela"]
        cr = m["canvasRect"]
        sobra_l = cr[0]
        sobra_r = jw - (cr[0] + cr[2])
        sobra_t = cr[1]
        sobra_b = jh - (cr[1] + cr[3])
        print(f"  TARJA  esq {sobra_l:.1f} px · dir {sobra_r:.1f} px · "
              f"topo {sobra_t:.1f} px · baixo {sobra_b:.1f} px")
        graves = [e for e in erros if "Failed to load resource" not in e and "favicon" not in e]
        print(f"  pageerror: {len(graves)}  {graves[:3]}")
        ctx.close()
    nav.close()
    pw.stop()


if __name__ == "__main__":
    main()
