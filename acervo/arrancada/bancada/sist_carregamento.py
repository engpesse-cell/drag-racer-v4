#!/usr/bin/env python3
"""bancada/sist_carregamento.py — PESO/TEMPO DA PRIMEIRA DOBRA no BUILD NO AR (Designer de Sistemas)

Mede no servidor de verdade (nginx), não na bancada: a bancada manda `Cache-Control: no-store`
e mediria cache quente falso. Alvo padrão: https://bancada.listerfy.com.br/_arrancada/

  1. CACHE FRIO   — CDP Network.setCacheDisabled(true): bytes de corpo, requisições, ms até a
     garagem ficar clicável (in-page, via rAF desde o primeiro documento).
  2. CACHE QUENTE — reload com cache ligado: corpo deve cair a ~0 (servidor devolve 304).
  3. GLB — em DUAS corridas com o mesmo carro/rival, cada .glb baixa 1x.

Números são impressos crus: KB de corpo, KB decodificados, contagem e ms. Sem opinião.

Uso:  python3 bancada/sist_carregamento.py [url]
Exit: 0 = critérios batidos · 1 = falha
"""
import sys
import time
from collections import Counter

from playwright.sync_api import sync_playwright

URL = (sys.argv[1] if len(sys.argv) > 1 else
       'https://bancada.listerfy.com.br/_arrancada/')

ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        "--mute-audio", "--autoplay-policy=no-user-gesture-required"]

INIT_MEDIDOR = """
localStorage.setItem('arrancada.cfg.v1', JSON.stringify({som:false, qualidade:'baixo'}));
(function f() {
  var g = document.getElementById('garagem');
  if (window.__esperando !== false && window.__jogo && g && g.classList.contains('on')) {
    window.__garagemMs = Math.round(performance.now());
    window.__esperando = false;
  }
  requestAnimationFrame(f);
})();
"""

JS_RECURSOS = """() => {
  var r = performance.getEntriesByType('resource');
  var o = { corpo: 0, decodificado: 0, n: 0, n304: 0, porTipo: {} };
  r.forEach(function (e) {
    var nome = e.name.split('?')[0];
    var ext = (nome.match(/\\.[a-z0-9]+$/i) || ['?'])[0].toLowerCase();
    o.corpo += (e.transferSize || 0);
    o.decodificado += (e.decodedBodySize || 0);
    o.n++;
    if (e.responseStatus === 304) o.n304++;
    o.porTipo[ext] = o.porTipo[ext] || { n: 0, corpo: 0 };
    o.porTipo[ext].n++;
    o.porTipo[ext].corpo += (e.transferSize || 0);
  });
  var nav = performance.getEntriesByType('navigation')[0];
  o.nav = nav ? { corpo: nav.transferSize || 0, decodificado: nav.decodedBodySize || 0,
                  dcl: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd) } : null;
  o.garagemMs = window.__garagemMs || null;
  return o;
}"""

falhas = []


def linha(nome, ok, det=''):
    print(('PASS  ' if ok else 'FAIL  ') + nome + ('  — ' + det if det else ''), flush=True)
    if not ok:
        falhas.append(nome)


def kb(b):
    return '%.0f KB' % (b / 1024.0)


def espera_garagem(pg, limite=240):
    t0 = time.time()
    while time.time() - t0 < limite:
        if pg.evaluate("() => !!(window.__jogo && document.getElementById('garagem')"
                       " && document.getElementById('garagem').classList.contains('on'))"):
            return True
        time.sleep(0.2)
    return False


def main():
    with sync_playwright() as pw:
        nav = pw.chromium.launch(args=ARGS)
        ctx = nav.new_context(viewport={'width': 1280, 'height': 800})
        pg = ctx.new_page()
        erros = []
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None)
        pg.add_init_script(INIT_MEDIDOR)
        cdp = ctx.new_cdp_session(pg)
        try:
            print('ALVO: ' + URL + '\n')
            # ---------------- 1. frio
            cdp.send('Network.setCacheDisabled', {'cacheDisabled': True})
            t0 = time.time()
            pg.goto(URL, wait_until='load', timeout=240000)
            ok_frio = espera_garagem(pg)
            frio_ms = int((time.time() - t0) * 1000)
            frio = pg.evaluate(JS_RECURSOS)

            # ---------------- 2. quente
            cdp.send('Network.setCacheDisabled', {'cacheDisabled': False})
            t0 = time.time()
            pg.reload(wait_until='load', timeout=240000)
            ok_quente = espera_garagem(pg)
            quente_ms = int((time.time() - t0) * 1000)
            quente = pg.evaluate(JS_RECURSOS)

            total_frio = frio['corpo'] + (frio['nav'] or {}).get('corpo', 0)
            total_quente = quente['corpo'] + (quente['nav'] or {}).get('corpo', 0)
            decod_frio = frio['decodificado'] + (frio['nav'] or {}).get('decodificado', 0)

            print('PRIMEIRA DOBRA até a garagem clicável')
            print('             tempo(py)  tempo(pg)   corpo     decodificado  req  304')
            print('frio        %7d ms  %7s ms  %8s  %11s  %4d  %3d' % (
                frio_ms, frio['garagemMs'], kb(total_frio), kb(decod_frio), frio['n'], frio['n304']))
            print('quente      %7d ms  %7s ms  %8s  %11s  %4d  %3d' % (
                quente_ms, quente['garagemMs'], kb(total_quente),
                kb(quente['decodificado'] + (quente['nav'] or {}).get('decodificado', 0)),
                quente['n'], quente['n304']))
            tipos = frio['porTipo']
            print('por tipo (frio): ' + ', '.join(
                '%s %s/%d' % (t, kb(tipos[t]['corpo']), tipos[t]['n'])
                for t in sorted(tipos, key=lambda t: -tipos[t]['corpo'])[:6]) + '\n')

            linha('L1 primeira dobra carrega', ok_frio and decod_frio > 0,
                  '%s decodificados em %d requisições; garagem em %s ms (pg)' % (
                      kb(decod_frio), frio['n'], frio['garagemMs']))
            linha('L2 cache quente baixa menos corpo', ok_quente and total_quente < total_frio * 0.5,
                  'corpo frio %s → quente %s (%d respostas 304)' % (
                      kb(total_frio), kb(total_quente), quente['n304']))
            linha('L3 cache quente não é mais lento', quente_ms <= max(frio_ms, 2000),
                  'frio %d ms → quente %d ms' % (frio_ms, quente_ms))

            # ---------------- 3. GLB em 2 corridas
            pedidos = []
            pg.on('request', lambda r: pedidos.append(r.url.split('?')[0])
                  if r.url.split('?')[0].endswith('.glb') else None)
            carro = pg.evaluate("() => window.__jogo.catalogo().find(function (c) { return c.tem; }).id")
            for _ in range(2):
                pg.evaluate("(id) => window.__jogo.escolhe(id)", carro)
                t0 = time.time()
                while time.time() - t0 < 60:
                    if pg.evaluate("() => window.__jogo.estado().estado === 'largada'"):
                        break
                    time.sleep(0.2)
                time.sleep(2.5)
            cont = Counter(p.split('/')[-1] for p in pedidos)
            glb = pg.evaluate("""() => performance.getEntriesByType('resource')
                .filter(function (e) { return /\\.glb/i.test(e.name.split('?')[0]); })
                .reduce(function (a, e) { return a + (e.transferSize || 0); }, 0)""")
            linha('L4 cada .glb baixa 1x em 2 corridas',
                  bool(cont) and all(n == 1 for n in cont.values()),
                  'pedidos %s · %s de GLB no fio' % (dict(cont), kb(glb)))
            linha('L5 zero pageerror no carregamento', not erros, '; '.join(erros[:2]) or 'nenhum')
        finally:
            ctx.close()
            nav.close()
    print('\nRESUMO: %d falha(s)%s' % (len(falhas), (': ' + ', '.join(falhas)) if falhas else ''))
    return 1 if falhas else 0


if __name__ == '__main__':
    sys.exit(main())
