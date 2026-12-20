#!/usr/bin/env python3
"""sonda_infra_mobile.py — infra de áudio medida no aparelho do dono (390×844).

O que mede, com número:
  1) latência do GESTO ao primeiro som audível (estado do AudioContext + primeiro
     bloco não-silencioso lido no AnalyserNode de saída do jogo);
  2) custo de CPU do áudio por bloco (ms gastos dentro do worklet, reportado em stats);
  3) retomada depois de pausa (Esc) e depois de aba em segundo plano (Page.setWebLifecycleState);
  4) falha de som: a CAUSA fica no diag.js e o aviso aparece como banner central ou não.

Uso: python3 bancada/sonda_infra_mobile.py
Saída: bancada/infra_mobile.json + tabela no stdout.
"""
import json, time
from playwright.sync_api import sync_playwright

URL = 'https://bancada.listerfy.com.br/?nc=%d' % int(time.time())
SAIDA = '/root/arrancada/bancada/infra_mobile.json'

HOOK = r"""
() => {
  window.__infra = { toque: 0, ctxAntes: null };
  document.addEventListener('pointerdown', function () {
    if (!window.__infra.toque) {
      window.__infra.toque = performance.now();
      window.__infra.ctxAntes = (window.Som && Som.contexto) ? Som.contexto.state : 'sem Som';
    }
  }, true);
  window.__infra.primeiroSom = function (limiar, tetoMs) {
    return new Promise(function (res) {
      var t0 = performance.now();
      function passo() {
        var r = window.Som ? Som.rms() : 0;
        if (r > limiar) return res({ ms: performance.now() - window.__infra.toque, rms: r,
                                     ctx: Som.contexto ? Som.contexto.state : '?' });
        if (performance.now() - t0 > tetoMs) return res({ ms: -1, rms: r, timeout: true,
                                     ctx: window.Som && Som.contexto ? Som.contexto.state : '?' });
        setTimeout(passo, 2);
      }
      passo();
    });
  };
}
"""

LETRAS = r"""
() => {
  var e = window.__jogo ? window.__jogo.estado() : null;
  var s = (window.Som && Som.stats) || {};
  var c = (window.Som && Som.contexto) || null;
  return {
    ctx: c ? c.state : 'sem ctx',
    base: c ? +c.baseLatency.toFixed(4) : null,
    saida: c ? +(c.outputLatency || 0).toFixed(4) : null,
    taxa: c ? c.sampleRate : null,
    rodando: window.Som ? Som.rodando === undefined ? null : null : null,
    som: window.Som ? Som.estado() : null,
    stats: { custoMs: s.custoMs, custoMax: s.custoMax, nivel: s.nivel, perdidos: s.perdidos,
             canto: s.canto, modo: s.modo, queued: s.queued },
    rms: window.Som ? Som.rms() : null,
    estadoJogo: e ? e.estado : null, fps: e ? e.fps : null,
    carro: e && e.carro ? e.carro.rpm : null
  };
}
"""

def medir_pagina(pg, rotulo, resultado):
    r = pg.evaluate(LETRAS)
    resultado[rotulo] = r
    return r

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--disable-dev-shm-usage', '--no-sandbox',
                                  '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    ctx = nav.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                          user_agent=('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 '
                          'like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile Safari/604.1'))
    pg = ctx.new_page()
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)[:200]))
    out = {'url': URL, 'viewport': '390x844', 'medidas': {}}

    pg.goto(URL, wait_until='domcontentloaded', timeout=240000)
    pg.wait_for_function('window.__jogo && window.Som', timeout=240000)
    pg.evaluate(HOOK)

    # 1) escolher o carro único e girar o motor antes do gesto (é o que o jogo faz ao abrir)
    pg.evaluate("() => { try { window.__jogo.escolhe('ej22b'); } catch (e) {} }")
    pg.wait_for_timeout(4000)
    out['medidas']['antes_do_gesto'] = medir_pagina(pg, 'antes', out['medidas'])

    # 2) GESTO: o jogo destrava o audio no primeiro comando de acelerador (jogo.js:528).
    # Tecla de Espaco = gesto de usuario de verdade para a politica de autoplay do Chromium.
    t0 = time.time()
    pg.keyboard.press('Space')
    lat = pg.evaluate("() => window.__infra.primeiroSom(0.0008, 12000)")
    out['latencia_gesto_ms'] = round(lat['ms'], 1) if lat.get('ms', -1) >= 0 else -1
    out['latencia_detalhe'] = lat
    out['toque_wall_s'] = round(time.time() - t0, 2)

    # 3) 6 s de jogo com o pé no fundo -> custo de CPU por bloco
    pg.evaluate("() => { try { window.__jogo.gas(true); } catch (e) {} }")
    pg.wait_for_timeout(6000)
    pg.evaluate("() => { try { window.__jogo.gas(false); } catch (e) {} }")
    out['medidas']['rodando_6s'] = medir_pagina(pg, 'rodando', out['medidas'])

    # 4) pausa (Esc) e volta
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(1500)
    out['medidas']['pausa'] = medir_pagina(pg, 'pausa', out['medidas'])
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(2000)
    out['medidas']['pos_pausa'] = medir_pagina(pg, 'pos_pausa', out['medidas'])

    # 5) aba em segundo plano (frozen) e retomada
    cdp = ctx.new_cdp_session(pg)
    try:
        cdp.send('Page.setWebLifecycleState', {'state': 'frozen'})
        time.sleep(2.0)
        cdp.send('Page.setWebLifecycleState', {'state': 'active'})
        pg.wait_for_timeout(2500)
        out['medidas']['pos_segundo_plano'] = medir_pagina(pg, 'pos_bg', out['medidas'])
    except Exception as e:
        out['erro_segundo_plano'] = str(e)[:200]

    out['erros_pagina'] = erros[:5]
    ctx.close()

    # 6) FALHA DE SOM: derruba o motor_worker.js e vê o que a tela faz
    ctx2 = nav.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    pg2 = ctx2.new_page()
    pg2.route('**/motor_worker.js*', lambda route: route.abort())
    pg2.goto(URL, wait_until='domcontentloaded', timeout=240000)
    pg2.wait_for_function('window.__jogo && window.Som', timeout=240000)
    pg2.evaluate("() => { try { window.__jogo.escolhe('ej22b'); } catch (e) {} }")
    pg2.wait_for_timeout(2500)
    pg2.keyboard.press('Space')
    pg2.wait_for_timeout(14000)
    pg2.evaluate("() => { try { HUD.mensagem('prova de banner', 'aviso', 900); } catch (e) {} }")
    pg2.wait_for_timeout(300)
    falha = pg2.evaluate(r"""
      () => {
        var m = document.querySelector('.hud-msg');
        return {
          msgClasse: m ? m.className : 'sem elemento',
          msgTexto: m ? m.textContent : '',
          bannerCentral: !!(m && m.className.indexOf(' on') >= 0),
          somFalha: window.Som ? Som.falha : 'sem Som',
          diag: (window.ARQ_DIAG ? ARQ_DIAG.falhas() : null),
          somPronto: window.Som ? Som.pronto : null,
          hudMsgFunciona: !!(m && m.className.indexOf(' on') >= 0)
        };
      }
    """)
    out['falha_de_som'] = falha
    ctx2.close()
    nav.close()

json.dump(out, open(SAIDA, 'w'), indent=1, ensure_ascii=False)

m = out['medidas']
print('# INFRA DE ÁUDIO · 390×844 (aparelho do dono, gesto real)')
print('  latência gesto → primeiro som: %s ms  (ctx antes do gesto: %s, depois: %s)' % (
    out['latencia_gesto_ms'], m['antes_do_gesto']['ctx'], m['latencia_detalhe'].get('ctx')))
print('  AudioContext: baseLatency %s s · outputLatency %s s · %s Hz' % (
    m['rodando_6s']['base'], m['rodando_6s']['saida'], m['rodando_6s']['taxa']))
print('  CPU do áudio: média %.3f ms/bloco · pior %.3f ms · orçamento do bloco 2,667 ms' % (
    m['rodando_6s']['stats']['custoMs'] or 0, m['rodando_6s']['stats']['custoMax'] or 0))
print('  blocos perdidos: %s · fila: %s · nível %.3f' % (
    m['rodando_6s']['stats']['perdidos'], m['rodando_6s']['stats']['queued'], m['rodando_6s']['stats']['nivel'] or 0))
print('\n# RETOMADA')
for k in ('pausa', 'pos_pausa', 'pos_segundo_plano'):
    if k in m:
        print('  %-18s ctx=%-9s rms=%.4f' % (k, m[k]['ctx'], m[k]['rms'] or 0))
print('\n# FALHA DE SOM (motor_worker abortado)')
f = out['falha_de_som']
print('  banner central .hud-msg.on: %s' % ('SIM' if f['bannerCentral'] else 'NÃO'))
print('  texto na tela: %r' % f['msgTexto'][:90])
print('  Som.falha: %r' % (f['somFalha'] or '')[:90])
print('  diag.js: %s' % json.dumps(f['diag'], ensure_ascii=False)[:220])
print('\n# json %s' % SAIDA)
