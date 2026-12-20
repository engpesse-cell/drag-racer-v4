#!/usr/bin/env python3
"""O CARRO NO QUADRO — quanto do frame o carro ocupa em cada tela (build NO AR, 3D real).

O dono disse que "o carro não aparece em nenhuma tela". Aqui isso vira número:
abre o jogo PUBLICADO (WebGL de verdade, não a bancada neutralizada), captura o grupo
do carro pelo `Pista.montaCarro` e projeta a caixa dele com a câmera corrente para
medir a % do quadro ocupada e se ele está dentro do frame.

Mede também se a tela cobre o canvas (overlay opaco): carro desenhado atrás de painel
opaco não "aparece" para quem joga.

Telas: garagem, dinamômetro (dino), corrida, palco/exposição.

Uso: python3 teste_carro_no_quadro.py [desktop|celular]
"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from qa_base import espera, linha, resumo  # noqa: E402

URL = os.environ.get("ARRANCADA_URL", "https://bancada.listerfy.com.br/_arrancada/")

HOOK = """
(function () {
  window.__grupos = window.__grupos || [];
  window.__render = window.__render || 0;
  var t = setInterval(function () {
    if (!window.THREE || !window.THREE.WebGLRenderer) return;
    clearInterval(t);
    var P = window.THREE.WebGLRenderer.prototype, orig = P.render;
    P.render = function (cena, cam) {
      window.__cena = cena; window.__cam = cam; window.__render++;
      return orig.apply(this, arguments);
    };
    if (window.Pista && window.Pista.montaCarro && !window.__hookCarro) {
      window.__hookCarro = true;
      var o = window.Pista.montaCarro;
      window.Pista.montaCarro = function () {
        var info = o.apply(this, arguments);
        try { if (info && info.grupo) window.__grupos.push(info.grupo); } catch (e) {}
        return info;
      };
    }
  }, 5);
})();
"""

MEDE_CARRO = """
() => {
  const cam = window.__cam, cena = window.__cena;
  if (!cam || !cena) return { erro: 'sem render capturado' };
  const THREE = window.THREE;
  const W = window.innerWidth, H = window.innerHeight;
  // grupo do carro: o ultimo montado que ainda esta na cena
  let grupo = null;
  (window.__grupos || []).forEach(function (g) {
    let p = g, naCena = false;
    while (p) { if (p === cena) { naCena = true; break; } p = p.parent; }
    if (naCena) grupo = g;
  });
  if (!grupo) return { erro: 'grupo do carro fora da cena', grupos: (window.__grupos || []).length };

  grupo.updateWorldMatrix(true, true);
  const bb = new THREE.Box3().setFromObject(grupo);
  if (bb.isEmpty()) return { erro: 'bbox vazia' };
  const pts = [];
  [bb.min.x, bb.max.x].forEach(function (x) {
    [bb.min.y, bb.max.y].forEach(function (y) {
      [bb.min.z, bb.max.z].forEach(function (z) { pts.push(new THREE.Vector3(x, y, z)); });
    });
  });
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  pts.forEach(function (p) {
    const v = p.clone().project(cam);
    const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
    x0 = Math.min(x0, sx); x1 = Math.max(x1, sx);
    y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
  });
  const larg = Math.max(0, x1 - x0), alt = Math.max(0, y1 - y0);
  const dentro = x1 > 0 && x0 < W && y1 > 0 && y0 < H;
  const visivelX = Math.max(0, Math.min(x1, W) - Math.max(x0, 0));
  const visivelY = Math.max(0, Math.min(y1, H) - Math.max(y0, 0));
  return {
    tela: [W, H],
    px: [Math.round(larg), Math.round(alt)],
    areaPct: +((larg * alt) / (W * H) * 100).toFixed(2),
    dentroDoFrame: dentro,
    areaVisivelPct: +((visivelX * visivelY) / (W * H) * 100).toFixed(2),
    mundo: { comprimento: +(bb.max.z - bb.min.z).toFixed(2),
             altura: +(bb.max.y - bb.min.y).toFixed(2),
             largura: +(bb.max.x - bb.min.x).toFixed(2) },
    camera: { fov: +cam.fov.toFixed(1), pos: cam.position.toArray().map(v => +v.toFixed(1)) },
    renders: window.__render
  };
}
"""

COBERTURA = """
() => {
  const W = window.innerWidth, H = window.innerHeight;
  const cv = document.getElementById('pista3d');
  const cobrem = [];
  document.querySelectorAll('body > div, body > section').forEach(function (e) {
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.5) return;
    const q = e.getBoundingClientRect();
    if (q.width < W * 0.97 || q.height < H * 0.97) return;
    const cor = cs.backgroundColor || '';
    const m = cor.match(/rgba?\\(([^)]+)\\)/);
    const alfa = m ? (m[1].split(',').length > 3 ? parseFloat(m[1].split(',')[3]) : 1) : 0;
    const img = cs.backgroundImage && cs.backgroundImage !== 'none';
    if (alfa > 0.85 || img) {
      cobrem.push({ id: e.id || e.className || e.tagName, alfa: +alfa.toFixed(2), imagem: !!img });
    }
  });
  return { viewport: [W, H], canvasVisivel: cv ? +getComputedStyle(cv).opacity > 0.5 : false,
           cobrem: cobrem };
}
"""


def mede_tela(pg, nome, ep):
    c = pg.evaluate(MEDE_CARRO)
    if c.get("erro"):
        linha("CARRO %s em %s" % (nome, ep), False, c["erro"])
        return
    cob = pg.evaluate(COBERTURA)
    tapado = [x for x in cob["cobrem"] if x["imagem"] or x["alfa"] > 0.85]
    ok = c["dentroDoFrame"] and c["areaVisivelPct"] >= 1.0 and not tapado
    det = ("%.2f%% do quadro (%sx%s px) · camera fov %s pos %s · carro %s m de comprimento" % (
        c["areaVisivelPct"], c["px"][0], c["px"][1], c["camera"]["fov"], c["camera"]["pos"],
        c["mundo"]["comprimento"]))
    if tapado:
        det += " · TAPADO por %s (%.2f%% bruto)" % (
            ", ".join("%s(alfa %s%s)" % (t["id"], t["alfa"], " imagem" if t["imagem"] else "")
                      for t in tapado[:3]), c["areaPct"])
    linha("CARRO %s em %s" % (nome, ep), ok, det)


def main():
    alvo = sys.argv[1] if len(sys.argv) > 1 else "desktop"
    celular = alvo == "celular"
    vp = {"width": 390, "height": 844} if celular else {"width": 1440, "height": 900}
    with __import__("playwright.sync_api", fromlist=["sync_playwright"]).sync_playwright() as pw:
        nav = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader",
                                      "--enable-unsafe-swiftshader", "--mute-audio"])
        c = nav.new_context(viewport=vp, has_touch=celular, is_mobile=celular)
        pg = c.new_page()
        pg.add_init_script("localStorage.setItem('arrancada.cfg.v1',"
                           " JSON.stringify({som:false,qualidade:'baixo'}));")
        pg.add_init_script(HOOK)
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:140]))
        pg.goto(URL, wait_until="load", timeout=180000)
        espera(pg, "() => !!(window.__jogo && window.__render > 0)", 300000, "primeiro quadro")
        espera(pg, "() => window.HUD && document.getElementById('garagem')", 120000, "garagem")

        # 1) GARAGEM (o carro esta na cena? a tela cobre?)
        pg.evaluate("() => { window.HUB && window.HUB.garagem(); }")
        time.sleep(4)
        mede_tela(pg, "GARAGEM", alvo)

        # 2) DINAMOMETRO
        pg.evaluate("() => window.HUB && window.HUB.abre('dino')")
        time.sleep(3)
        mede_tela(pg, "DINAMOMETRO", alvo)

        # 3) CORRIDA (carro com carro, o primeiro jogavel)
        pg.evaluate("""() => { const c = window.__jogo.catalogo().filter(x => x.tem)[0];
            window.HUB && window.HUB.fecha();
            if (window.HUD && window.HUD.menu.aberto()) window.HUD.menu.fecha();
            window.__jogo.escolhe(c.id); }""")
        try:
            espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 240000, "verde")
            time.sleep(5)
            mede_tela(pg, "CORRIDA", alvo)
            st = pg.evaluate("() => window.__jogo.estado()")
            print("      corrida: carro %s | cfg pico %s Nm / %s hp | redline %s" % (
                st.get("cfg") and "ok", st["cfg"] and st["cfg"]["picoTq"],
                st["cfg"] and st["cfg"]["picoPotHp"], st["cfg"] and st["cfg"]["redline"]),
                flush=True)
        except Exception as e:
            linha("CARRO CORRIDA em %s" % alvo, False, "%s: %s" % (type(e).__name__, e))

        # 4) PALCO / EXPOSICAO
        try:
            pg.evaluate("() => { const c = window.__jogo.catalogo().filter(x => x.tem)[0];"
                        " window.__jogo.exposicao && window.__jogo.exposicao(c.id); }")
            time.sleep(6)
            mede_tela(pg, "PALCO", alvo)
        except Exception as e:
            linha("CARRO PALCO em %s" % alvo, False, "%s: %s" % (type(e).__name__, e))

        if erros:
            linha("CARRO sem erro de JS (%s)" % alvo, False, "; ".join(erros[:3]))
        c.close()
        nav.close()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
