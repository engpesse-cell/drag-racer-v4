"""probe_fluxo.py — PROVA DO FLUXO NOVO NO DOMINIO RAIZ (22/11)

Testa ponta a ponta, no servidor de verdade, o que o dono pediu:
  1) tela inicial simples na raiz, leve (mede bytes/tempo da raiz)
  2) tela inicial > modo > veículo > oponente > jogar
  3) dinâmica de carroceria (Inercia.diag: phi em graus, curso em mm)
  4) câmera POV com regulagem (altura/frente-frás) — lê Cameras.pov() depois de mexer
  5) masterização do som (Som.mede: pico/rms em dBFS e amostras clipadas)
  6) leveza (__qualidade: mpixels, draw calls, triângulos, ms de quadro)

Uso: python probe_fluxo.py [modo]   modo = solo (padrão) | ia | livre
Saída: fluxo.json + fluxo_*.png em /root/arrancada/pecas
"""
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

PECAS = Path('/root/arrancada/pecas')
BASE = 'https://bancada.listerfy.com.br'
MODO = sys.argv[1] if len(sys.argv) > 1 else 'solo'
ESPERA = 120

ARGS = [
    '--use-gl=swiftshader',
    '--enable-unsafe-swiftshader',
    '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
]

MEDE_RAIZ = """() => {
  var r = performance.getEntriesByType('resource');
  var bytes = 0; r.forEach(function (e) { bytes += (e.transferSize || 0); });
  return {
    url: location.pathname,
    bytes_recurso_total: bytes,
    requisicoes: r.length,
    dcl_ms: Math.round(performance.timing.domContentLoadedEventEnd - performance.timing.navigationStart),
    load_ms: Math.round(performance.timing.loadEventEnd - performance.timing.navigationStart),
    passo: window.__inicio ? window.__inicio.passo() : null,
    carros_no_catalogo: document.querySelectorAll('#lista-carros .carro').length
  };
}"""

DIAG = """() => {
  var o = { t: Math.round(performance.now()) };
  try { var d = window.__jogo.diag(); o.estado = d.estado; o.kmh = d.kmh; o.km = d.km; } catch (e) { o.erroDiag = String(e).slice(0, 80); }
  o.qualidade = window.__qualidade || null;
  try { o.inercia = window.Inercia.diag(); } catch (e) { o.inercia = null; }
  try { o.som = { pronto: Som.pronto, pela: Som.pela, cilindros: Som.cilindros, master: Som.master, stats: Som.stats }; } catch (e) { o.som = null; }
  try { o.pov = Cameras.pov(); } catch (e) { o.pov = null; }
  try { o.dpr = window.devicePixelRatio; } catch (e) {}
  o.fluxo = !!window.__fluxoAuto;
  return o;
}"""

MEDE_SOM = """async (ms) => { try { return await Som.mede(ms); } catch (e) { return { erro: String(e) }; } }"""


def main():
    out = {'base': BASE, 'modo': MODO, 'modos': {}}
    with sync_playwright() as p:
        nav = p.chromium.launch(args=ARGS)
        pg = nav.new_page(viewport={'width': 1440, 'height': 900})
        erros = []
        pg.on('pageerror', lambda e: erros.append(str(e)[:200]))

        # ---------------------------------------------------------------- 1. raiz
        pg.goto(BASE + '/', wait_until='load', timeout=60000)
        pg.wait_for_timeout(1200)
        out['raiz'] = pg.evaluate(MEDE_RAIZ)
        pg.screenshot(path=str(PECAS / 'fluxo_1_inicio.png'))

        # ---------------------------------------------------------------- 2. modo
        pg.click('#bt-entrar')
        pg.wait_for_timeout(500)
        out['modos']['passo_modo'] = pg.evaluate('() => window.__inicio.passo()')
        pg.screenshot(path=str(PECAS / 'fluxo_2_modo.png'))

        # arrancada (primeira opção) ou pista livre (segunda)
        idx = 1 if MODO == 'livre' else 0
        pg.locator('#op-modo .opcao').nth(idx).click()
        pg.wait_for_timeout(900)

        # ---------------------------------------------------------------- 3. veículo
        out['modos']['passo_carro'] = pg.evaluate('() => window.__inicio.passo()')
        out['modos']['carros_carregados'] = pg.evaluate("() => document.querySelectorAll('#lista-carros .carro').length")
        pg.screenshot(path=str(PECAS / 'fluxo_3_carro.png'))
        # escolhe o Audi pelo id (prova e' sempre o mesmo carro)
        alvo = pg.locator('#lista-carros .carro[data-id="audi"]')
        (alvo if alvo.count() else pg.locator('#lista-carros .carro').first).click()
        pg.wait_for_timeout(900)

        # ---------------------------------------------------------------- 4. oponente
        out['modos']['passo_oponente'] = pg.evaluate('() => window.__inicio.passo()')
        idx_op = {'solo': 0, 'ia': 1, 'online': 2}.get(MODO, 0)
        if MODO == 'livre':
            idx_op = 0                      # no livre não há adversário
        pg.locator('#op-oponente .opcao').nth(idx_op).click()
        pg.wait_for_timeout(400)
        out['modos']['resumo'] = pg.inner_text('#resumo')
        out['modos']['url_do_jogo'] = pg.evaluate('() => window.__inicio.url()')
        pg.screenshot(path=str(PECAS / 'fluxo_4_oponente.png'))

        # ---------------------------------------------------------------- 5. jogar
        pg.click('#bt-jogar')
        try:
            pg.wait_for_url('**/jogo.html*', timeout=20000)
        except Exception as e:
            out['modos']['nav_erro'] = str(e)[:120]
        estado = None
        for _ in range(ESPERA // 2):
            pg.wait_for_timeout(2000)
            try:
                estado = pg.evaluate(DIAG)
            except Exception as e:
                estado = {'estado': 'eval:' + str(e)[:80]}
            if estado.get('estado') in ('largada', 'corrida'):
                break
        out['jogo_no_arranque'] = estado

        # som: um clique real no canvas libera o AudioContext (política do navegador)
        try:
            pg.click('canvas', position={'x': 400, 'y': 300})
        except Exception as e:
            out['clique_canvas'] = str(e)[:100]

        # deixa o motor pegar e o semáforo correr
        for _ in range(12):
            pg.wait_for_timeout(1500)
            estado = pg.evaluate(DIAG)
            if estado.get('estado') == 'corrida':
                break
        pg.wait_for_timeout(3000)
        out['corrida'] = pg.evaluate(DIAG)
        pg.screenshot(path=str(PECAS / 'fluxo_5_corrida.png'))

        # ---------------------------------------------------------------- 6. som medido
        out['som_medido'] = pg.evaluate(MEDE_SOM, 3000)
        out['som_estado'] = pg.evaluate('() => ({ pronto: Som.pronto, pela: Som.pela, master: Som.master, falha: Som.falha, info: Som.info })')

        # ---------------------------------------------------------------- 7. POV
        pg.keyboard.press('v')
        pg.wait_for_timeout(700)
        out['pov_painel_aberto'] = pg.evaluate("() => { var p = document.getElementById('povbox'); return p ? getComputedStyle(p).display !== 'none' : false; }")
        pg.screenshot(path=str(PECAS / 'fluxo_6_pov.png'))

        antes = pg.evaluate('() => ({ pov: Cameras.pov(), cam: (window.Cameras && Cameras.pose) ? Cameras.pose() : null })')
        # sobe 0,30 m a câmera pelo controle de verdade (range de altura)
        out['pov_slider'] = pg.evaluate("""() => {
          var r = document.querySelector('#povbox input[data-k="alt"]');
          if (!r) return 'sem slider';
          r.value = String(Math.min(0.55, Number(r.value) + 0.30));
          r.dispatchEvent(new Event('input', { bubbles: true }));
          r.dispatchEvent(new Event('change', { bubbles: true }));
          return { valor: r.value, pov: Cameras.pov() };
        }""")
        pg.wait_for_timeout(1200)
        depois = pg.evaluate('() => ({ pov: Cameras.pov(), cam: (window.Cameras && Cameras.pose) ? Cameras.pose() : null })')
        out['pov_antes'] = antes
        out['pov_depois'] = depois
        pg.screenshot(path=str(PECAS / 'fluxo_7_pov_levantada.png'))

        # ---------------------------------------------------------------- 8. leveza
        pg.wait_for_timeout(4000)
        out['qualidade_final'] = pg.evaluate('() => window.__qualidade || null')
        out['quadros'] = pg.evaluate("""() => new Promise(function (res) {
          var n = 0, t0 = performance.now();
          function conta() { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(conta); else res({ quadros: n, ms: Math.round((performance.now() - t0) / n) }); }
          requestAnimationFrame(conta);
        })""")
        out['erros_js'] = erros[:12]
        nav.close()
    (PECAS / 'fluxo.json').write_text(json.dumps(out, indent=1, ensure_ascii=False))
    print(json.dumps({k: out[k] for k in ('raiz', 'modos', 'som_medido', 'pov_slider', 'fps' if 'fps' in out else 'quadros', 'qualidade_final', 'erros_js') if k in out}, indent=1, ensure_ascii=False))


if __name__ == '__main__':
    main()
