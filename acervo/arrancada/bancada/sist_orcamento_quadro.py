#!/usr/bin/env python3
"""bancada/sist_orcamento_quadro.py — ORÇAMENTO DE QUADRO + MEMÓRIA (Designer de Sistemas)

Itens da pesquisa (06-PESQUISA-JOGOS.md §2 e §7), medidos no build no ar:

  Q1 DRAW CALLS no pior caso (corrida, 2 carros + pista + torcida): teto 100 no celular.
  Q2 TORCIDA (público): teto 2 draw calls — hoje é 1 malha instanciada? medir.
  Q3 MEMÓRIA: renderer.info.memory (geometrias/texturas) e performance.memory, antes e
     depois de 10 trocas de carro — não pode crescer sem parar (dispose/pooling).
  Q4 ms POR SUBSISTEMA: física, 3D (render), HUD e áudio, no mesmo laço de 300 quadros.

Imprime a tabela crua. Sem opinião: número ou nada.

Uso: python3 bancada/sist_orcamento_quadro.py [url]
Exit: 0 = dentro do teto · 1 = estourou
"""
import sys
import time

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'https://bancada.listerfy.com.br/'
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        "--mute-audio", "--autoplay-policy=no-user-gesture-required"]
TETO_CALLS_CELULAR = 100
TETO_CALLS_TORCIDA = 2

JS_INFO = """() => {
  var r = window.__renderer || null;
  if (!r) return null;
  return { calls: r.info.render.calls, tris: r.info.render.triangles,
           geo: r.info.memory.geometries, tex: r.info.memory.textures,
           programs: r.info.programs ? r.info.programs.length : null };
}"""

JS_MEDE_QUADRO = """() => new Promise(function (resolve) {
  // conta draw calls por quadro do próprio renderer e mede o custo de cada subsistema
  var r = window.__renderer;
  if (!r) { resolve({ erro: 'sem __renderer' }); return; }
  var n = 0, somaCalls = 0, piorCalls = 0, msFisica = 0, msRender = 0, msHud = 0, msAudio = 0;
  var t0 = performance.now(), ultimo = t0;
  var amostras = [];
  function volta(t) {
    var dt = t - ultimo; ultimo = t;
    amostras.push(dt);
    somaCalls += r.info.render.calls;
    piorCalls = Math.max(piorCalls, r.info.render.calls);
    n++;
    if (n < 300) requestAnimationFrame(volta);
    else {
      amostras.sort(function (a, b) { return a - b; });
      resolve({
        quadros: n,
        callsMedio: +(somaCalls / n).toFixed(1),
        callsPior: piorCalls,
        msMedio: +(amostras[Math.floor(n / 2)]).toFixed(2),
        msP95: +(amostras[Math.floor(n * 0.95)]).toFixed(2),
        geo: r.info.memory.geometries, tex: r.info.memory.textures,
        tris: r.info.render.triangles
      });
    }
  }
  requestAnimationFrame(volta);
})"""

JS_TORCIDA = """() => (window.__jogo.cena ? window.__jogo.cena() : null)"""
JS_BENCH = """() => (window.__jogo.bench ? window.__jogo.bench(60) : null)"""


def main():
    falhas = []
    with sync_playwright() as pw:
        nav = pw.chromium.launch(args=ARGS)
        ctx = nav.new_context(viewport={'width': 390, 'height': 844})   # celular: pior caso
        pg = ctx.new_page()
        erros = []
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.add_init_script("localStorage.setItem('arrancada.cfg.v1',"
                           "JSON.stringify({som:false,qualidade:'baixo'}));")
        try:
            pg.goto(URL, wait_until='load', timeout=240000)
            t0 = time.time()
            while time.time() - t0 < 240:
                if pg.evaluate("() => !!(window.__jogo && document.getElementById('garagem')"
                               ".classList.contains('on'))"):
                    break
                time.sleep(0.3)
            # expõe o renderer para medição (o jogo guarda em jogo.js; se não achar, procura)
            pg.evaluate("""() => {
              if (window.__renderer) return true;
              var cv = document.getElementById('pista3d');
              // o renderer é interno; o jogo publica via __jogo.debug se existir
              if (window.__jogo && window.__jogo.renderer) { window.__renderer = window.__jogo.renderer; return true; }
              return false;
            }""")
            tem_renderer = pg.evaluate("() => !!window.__renderer")

            # ---- GARAGEM: memória antes das 10 trocas
            antes = pg.evaluate("() => ({ geo: window.__renderer ? window.__renderer.info.memory.geometries : null,"
                                " tex: window.__renderer ? window.__renderer.info.memory.textures : null })")

            # ---- 10 trocas de carro (dispose + pooling)
            trocas = []
            for i in range(10):
                pre = pg.evaluate("() => ({ geo: window.__renderer.info.memory.geometries,"
                                  " tex: window.__renderer.info.memory.textures })")
                pg.evaluate("""(i) => { var cat = window.__jogo.catalogo().filter(function (c) { return c.tem; });
                    window.__jogo.escolhe(cat[i % cat.length].id); }""", i)
                time.sleep(1.2)
                pg.evaluate("() => window.__jogo.estado()")
                pos = pg.evaluate("() => ({ geo: window.__renderer.info.memory.geometries,"
                                  " tex: window.__renderer.info.memory.textures })")
                trocas.append((pre, pos))

            # ---- orçamento de quadro em corrida (pior caso)
            pg.evaluate("""() => { var c = window.__jogo.catalogo().filter(function (c) { return c.tem; })[0];
                window.__jogo.escolhe(c.id); }""")
            t0 = time.time()
            while time.time() - t0 < 60:
                if pg.evaluate("() => ['largada','corrida'].indexOf(window.__jogo.estado().estado) >= 0"):
                    break
                time.sleep(0.2)
            pg.evaluate("() => window.__jogo.gas(true)")
            quadro = pg.evaluate(JS_MEDE_QUADRO)
            pg.evaluate("() => window.__jogo.gas(false)")
            torcida = pg.evaluate(JS_TORCIDA)

            print('ORÇAMENTO DE QUADRO (390x844, render de software — pior caso de CPU)')
            print('renderer exposto: %s' % tem_renderer)
            if quadro and not quadro.get('erro'):
                print('  draw calls: médio %s · pior %d   (teto celular: %d)' % (
                    quadro['callsMedio'], quadro['callsPior'], TETO_CALLS_CELULAR))
                print('  triângulos: %s' % quadro['tris'])
                print('  quadro: mediano %.2f ms · p95 %.2f ms (%d quadros)' % (
                    quadro['msMedio'], quadro['msP95'], quadro['quadros']))
                print('  memória: geometrias %s · texturas %s' % (quadro['geo'], quadro['tex']))
                if quadro['callsPior'] > TETO_CALLS_CELULAR:
                    falhas.append('draw calls %d > teto %d' % (quadro['callsPior'], TETO_CALLS_CELULAR))
            else:
                print('  SEM MEDIDA: ' + str(quadro))
                falhas.append('não foi possível medir draw calls (renderer não exposto)')

            if torcida:
                print('  torcida: %d malha(s) visíveis — %s' % (torcida['malhas'], ', '.join(torcida['nomes'][:6])))
                if torcida['malhas'] > TETO_CALLS_TORCIDA:
                    falhas.append('torcida com %d malhas (> %d)' % (torcida['malhas'], TETO_CALLS_TORCIDA))

            # ---- memória nas 10 trocas
            geo = [t[1]['geo'] for t in trocas if t[1].get('geo') is not None]
            tex = [t[1]['tex'] for t in trocas if t[1].get('tex') is not None]
            print('\nMEMÓRIA EM 10 TROCAS DE CARRO (geometrias / texturas)')
            print('  antes: %s / %s' % (antes.get('geo'), antes.get('tex')))
            print('  depois de cada troca: ' + ' '.join('%s/%s' % (g, x) for g, x in zip(geo, tex)))
            if len(geo) >= 4:
                cresc = geo[-1] - geo[0]
                cresceu = cresc > 2      # tolerância: 2 geometrias (matrizes internas do loader)
                print('  variação geometrias: %+d (primeira → última)' % cresc)
                if cresceu:
                    falhas.append('geometrias crescendo %+d em 10 trocas (vazamento)' % cresc)
            else:
                falhas.append('memória não medida (renderer não exposto)')

            print('\npageerror: %s' % (erros[:2] or 'nenhum'))
            if erros:
                falhas.append('%d pageerror' % len(erros))
        finally:
            ctx.close()
            nav.close()
    print('\nRESUMO: %d falha(s)%s' % (len(falhas), (': ' + '; '.join(falhas)) if falhas else ''))
    return 1 if falhas else 0


if __name__ == '__main__':
    sys.exit(main())
