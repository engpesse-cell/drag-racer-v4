#!/usr/bin/env python3
"""ORÇAMENTO DE QUADRO — draw calls, triângulos e custo por subsistema (build NO AR).

Critério do dono/pesquisa: **≤ 100 draw calls no celular** e **≤ 2 para a torcida**,
com ms por subsistema. Este teste lê os NÚMEROS REAIS do renderer no jogo publicado:

  renderer.info.render.calls / triangles        (o que a GPU manda desenhar)
  Pista.plateia.draws                            (os draws da torcida)
  Pista.plateia.pessoas / blocos / triângulos
  fps do próprio jogo (estado().fps) e ms de quadro medidos por rAF

Atenção medida: esta máquina não tem GPU (SwiftShader por software), então ms/fps
AQUI não representam o celular do jogador — o número que vale para o portão é o de
draw calls/triângulos; o ms por subsistema é reportado com o renderer provado na tela.

Uso: python3 teste_quadro.py [desktop|celular]
"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from qa_base import espera, linha, resumo  # noqa: E402

URL = os.environ.get("ARRANCADA_URL", "https://bancada.listerfy.com.br/_arrancada/")
LIMITE_DRAWS = 100
LIMITE_TORCIDA = 2

HOOK = """
(function () {
  var t = setInterval(function () {
    if (!window.THREE || !window.THREE.WebGLRenderer) return;
    clearInterval(t);
    var P = window.THREE.WebGLRenderer.prototype, orig = P.render;
    P.render = function (cena, cam) {
      window.__rend = this; window.__cena = cena; window.__cam = cam;
      window.__renders = (window.__renders || 0) + 1;
      return orig.apply(this, arguments);
    };
  }, 5);
})();
"""

MEDE = """
() => {
  const r = window.__rend;
  const out = { temRenderer: !!r };
  if (r && r.info && r.info.render) {
    out.calls = r.info.render.calls;
    out.triangulos = r.info.render.triangles;
    out.pontos = r.info.render.points;
    out.linhas = r.info.render.lines;
    out.geometrias = r.info.memory ? r.info.memory.geometries : null;
    out.texturas = r.info.memory ? r.info.memory.textures : null;
  }
  try {
    const gl = r.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    out.gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'sem extensao';
    out.vendor = ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : 'sem extensao';
  } catch (e) { out.gpu = 'erro: ' + e.message; }
  out.pista = window.Pista && window.Pista.plateia ? window.Pista.plateia : null;
  out.carros = window.Pista && window.Pista.arte ? window.Pista.arte : null;
  // objetos na cena por tipo (prova de instancing)
  if (window.__cena) {
    let malhas = 0, instanciadas = 0, sprites = 0, grupos = 0;
    window.__cena.traverse(function (o) {
      if (o.isInstancedMesh) instanciadas++;
      else if (o.isMesh) malhas++;
      if (o.isSprite) sprites++;
      if (o.isGroup) grupos++;
    });
    out.cena = { malhas: malhas, instanciadas: instanciadas, sprites: sprites, grupos: grupos };
  }
  out.fpsJogo = window.__jogo && window.__jogo.estado ? window.__jogo.estado().fps : null;
  out.estado = window.__jogo && window.__jogo.estado ? window.__jogo.estado().estado : null;
  return out;
}
"""

MEDE_MS = """
() => new Promise(function (resolve) {
  const amostras = [];
  let ultimo = performance.now(), n = 0;
  function passo(t) {
    amostras.push(t - ultimo); ultimo = t;
    if (++n < 25) requestAnimationFrame(passo);
    else {
      amostras.sort(function (a, b) { return a - b; });
      const med = amostras[Math.floor(amostras.length / 2)];
      resolve({ n: amostras.length, mediana: +med.toFixed(1),
                pior: +amostras[amostras.length - 1].toFixed(1),
                fps: +(1000 / med).toFixed(1) });
    }
  }
  requestAnimationFrame(passo);
});
"""


def main():
    alvo = sys.argv[1] if len(sys.argv) > 1 else "celular"
    celular = alvo != "desktop"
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
        espera(pg, "() => !!(window.__jogo && window.__renders > 2)", 120000, "primeiros quadros")
        # entra na corrida: é ali que o orçamento importa (tolera falha e mede a garagem)
        escolha = pg.evaluate("""() => { const c = window.__jogo.catalogo().filter(x => x.tem)[0];
            window.HUB && window.HUB.fecha();
            if (window.HUD && window.HUD.menu.aberto()) window.HUD.menu.fecha();
            if (!c) return { erro: 'nenhum carro com tem=true' };
            window.__jogo.escolhe(c.id);
            return { id: c.id, nome: c.nome }; }""")
        print("  carro escolhido: %s" % (escolha,), flush=True)
        dentro = False
        try:
            espera(pg, "() => ['largada','corrida'].includes(window.__jogo.estado().estado)",
                   60000, "largada")
            dentro = True
        except Exception:
            print("  AVISO: nao entrou na corrida; medindo o quadro na GARAGEM", flush=True)
        time.sleep(4)
        print("  estado: %s" % pg.evaluate("() => window.__jogo.estado().estado"), flush=True)

        m = pg.evaluate(MEDE)
        print("  GPU desta bancada: %s / %s" % (m.get("vendor"), m.get("gpu")), flush=True)
        if m.get("pista"):
            p = m["pista"]
            linha("TORCIDA draws <= %d" % LIMITE_TORCIDA,
                  p.get("draws", 99) <= LIMITE_TORCIDA,
                  "draws=%s · %s pessoas em %s blocos · %s triângulos" % (
                      p.get("draws"), p.get("pessoas"), p.get("blocos"),
                      p.get("triangulos") or p.get("tris") or "?"))
        else:
            linha("TORCIDA draws <= %d" % LIMITE_TORCIDA, False,
                  "Pista.plateia nao informou (nem existe): sem numero para medir")
        linha("DRAWS do quadro <= %d" % LIMITE_DRAWS, (m.get("calls") or 999) <= LIMITE_DRAWS,
              "renderer.info.render.calls=%s · triangulos=%s · geometrias=%s · texturas=%s" % (
                  m.get("calls"), m.get("triangulos"), m.get("geometrias"), m.get("texturas")))
        print("      cena: %s" % (m.get("cena"),), flush=True)
        ms = pg.evaluate(MEDE_MS)
        linha("FPS/ms medidos NESTA bancada (sem GPU)", True,
              "mediana %.1f ms (%.1f fps) pior %.1f ms · fps do proprio jogo %s · %s" % (
                  ms["mediana"], ms["fps"], ms["pior"], m.get("fpsJogo"), alvo))
        print("      AVISO: %s e' software nesta VM — o ms nao vale como desempenho de "
              "celular; o numero que vale e' draw calls/triangulos acima." % (m.get("gpu"),),
              flush=True)
        if erros:
            linha("QUADRO sem erro de JS", False, "; ".join(erros[:3]))
        c.close()
        nav.close()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
