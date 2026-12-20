"""Print do MODO PISTA LIVRE (rota 66) com prova medida, sem depender do navegador interativo.

Uso:  python shot_livre.py <saida.png> [carro] [espera_s] [dirigir_s]
  - abre a URL de pista livre no Chromium headless
  - espera a tela de carga sumir (ou estoura o prazo)
  - com `dirigir_s > 0` pede ao jogo para pisar no acelerador (`&dirigir=1`) e deixa
    rodar esse tempo antes do print — é o que faz o trânsito chegar perto da câmera
  - lê o estado do jogo (estado, velocidade, trânsito, arena escondida) e grava no stdout
  - salva o PNG do canvas inteiro
"""
import sys, json, time
from playwright.sync_api import sync_playwright

OUT = sys.argv[1] if len(sys.argv) > 1 else '/root/arrancada/pecas/rota66_livre.png'
CARRO = sys.argv[2] if len(sys.argv) > 2 else 'audi'
ESPERA = float(sys.argv[3]) if len(sys.argv) > 3 else 45.0
DIRIGIR_S = float(sys.argv[4]) if len(sys.argv) > 4 else 0.0
URL = ('https://bancada.listerfy.com.br/antigo.html?carro=%s&pista=rota66'
       '&modo=livre&auto=1%s&v=%d' % (CARRO, '&dirigir=1' if DIRIGIR_S > 0 else '',
                                      int(time.time())))

erros = []
with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
                                  '--disable-gpu-sandbox', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 720, 'height': 405}, device_scale_factor=1)
    pg.on('pageerror', lambda e: erros.append('pageerror: %s' % e))
    pg.on('console', lambda m: erros.append('console.%s: %s' % (m.type, m.text))
          if m.type in ('error', 'warning') else None)
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    # ARRANQUE FORÇADO (21/11): a página passou a abrir no HUB (garagem/moto) e só chama
    # Jogo.carrega() quando o dono clica. Para o print, o pedido é feito daqui — sem isso
    # a sonda esperava 60 s e fotografava a tela de garagem ("saiu_da_carga": false).
    try:
        pg.evaluate('''() => {
            // o HUB (login/menu) cobre o canvas: para o print ele sai da frente.
            var h = document.getElementById('hub'); if (h) h.style.display = 'none';
            var g = document.getElementById('garagem'); if (g) g.classList.remove('on');
            try { window.__pediuJogo = true; } catch (e) {}
            if (window.Jogo && Jogo.estado && Jogo.estado() === 'parado' && Jogo.carrega) {
                Jogo.carrega();
            }
            return window.Jogo ? Jogo.estado() : null;
        }''')
    except Exception as exc:
        print('aviso: nao consegui forcar o arranque:', exc)

    t0 = time.time()
    saiu = False
    while time.time() - t0 < ESPERA:
        try:
            # só considera carregado quando o jogo SAIR da largada: com a máquina sob
            # carga a prontidão dos carros chega perto dos 15 s, e amostrar antes disso
            # foi o que fez eu achar que o modo estava travado.
            est = pg.evaluate('''() => {
                const j = (window.__jogo && window.__jogo.diag) ? window.__jogo.diag() : null;
                return {
                  carga: !!document.getElementById('carga-tela'),
                  estado: j && j.estado,
                  pronto: window.__pronto || null
                };
            }''')
            if (not est['carga']) and est['estado'] == 'corrida':
                saiu = True
                break
        except Exception:
            pass
        pg.wait_for_timeout(500)

    # deixa rodar: sem isso o print pega o carro parado na faixa de largada
    if DIRIGIR_S > 0:
        pg.wait_for_timeout(int(DIRIGIR_S * 1000))
    else:
        pg.wait_for_timeout(2500)

    estado = pg.evaluate('''() => {
        const j = (window.__jogo && window.__jogo.diag) ? window.__jogo.diag() : null;
        // `diag()` publica o ID do carro e o estado; a física vem de `estado()`
        // (MEDIDO: ler `j.carro.x` devolvia undefined e o print dizia "vel nan").
        const s = (window.__jogo && window.__jogo.estado) ? window.__jogo.estado() : null;
        const t = window.TRANSITO && window.TRANSITO.medir ? window.TRANSITO.medir() : null;
        const e = window.TRANSITO && window.TRANSITO.est ? window.TRANSITO.est : null;
        let perto = null;
        const px = (s && s.carro) ? s.carro.x : 0;
        // a lista de carros do trânsito vive no fechamento; o que sai de fora é `medir().pos`
        // (MEDIDO: `est.carros` é undefined — o campo do estado é `carrosVisiveis`).
        if (t && t.pos && t.pos.length) {
          perto = t.pos.map(c => +(c.x - px).toFixed(1)).sort((a,b)=>a-b).slice(0,6);
        }
        return {
          estado: j && j.estado, carro: j && j.carro, tris: j && j.tris, calls: j && j.calls,
          fps: s ? s.fps : null,
          tempo_corrida: s ? s.tempo : null,
          x_m: s && s.carro ? s.carro.x : null,
          vel_kmh: s && s.carro ? Math.round(s.carro.v * 3.6) : null,
          marcha: s && s.carro ? s.carro.marcha : null,
          prontidao: window.__pronto || null,
          livre: window.__LIVRE === true,
          dirigir: window.__dirLivre === true,
          arenaFora: window.Pista ? Pista.__arenaFora : null,
          areia: window.Pista ? Pista.__areia : null,
          transito: t ? { ligado: t.ligado, carros: t.carros, faixas: t.faixas } : null,
          transito_perto_m: perto,
          cenario: (window.Cenario && Cenario.pecas) ? Cenario.pecas() : null,
          cam: (function () { const c = window.__camera; return c ? [+c.position.x.toFixed(1),
                 +c.position.y.toFixed(1), +c.position.z.toFixed(1)] : null; })(),
          hud: (document.querySelector('#hud') || document.body).innerText
                 .replace(/\\s+/g, ' ').slice(0, 120)
        };
    }''')
    try:
        # o HUB pode se reabrir sozinho (login/menu): garante a tela limpa no clique
        pg.evaluate('''() => { var h = document.getElementById('hub'); if (h) h.style.display = 'none'; }''')
        pg.screenshot(path=OUT, timeout=9000)
    except Exception as e:
        erros.append('screenshot: %s' % str(e)[:120])
        # Plano B medido: o page.screenshot fica preso em "waiting for fonts to load" e
        # estoura; o captureScreenshot do CDP com fromSurface=False não passa pelo
        # compositor e sai na hora.
        try:
            cdp = pg.context.new_cdp_session(pg)
            b64 = cdp.send('Page.captureScreenshot', {'format': 'png', 'fromSurface': False,
                                                      'captureBeyondViewport': False})['data']
            open(OUT, 'wb').write(__import__('base64').b64decode(b64))
            erros.append('screenshot: salvo pelo CDP')
        except Exception as e2:
            erros.append('screenshot CDP: %s' % str(e2)[:120])
    nav.close()

print(json.dumps({'saiu_da_carga': saiu, 'url': URL, 'diag': estado,
                  'erros': erros[:6], 'png': OUT}, indent=1, ensure_ascii=False))
