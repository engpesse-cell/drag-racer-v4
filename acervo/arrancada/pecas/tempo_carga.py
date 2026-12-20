"""Mede a CARGA do jogo etapa por etapa (item 2 da lista do dono: "carga lenta").

O carregador (carrega-jogo.js) loga `[3D] passo/total arquivo` a cada script que
termina. Aqui cada linha é carimbada com o tempo real e o total até a pista ficar
jogável (`estado corrida`), mais o que o próprio jogo mede (`__bootEtapa`).

Uso: python tempo_carga.py [espera_s]
"""
import sys, json, time
from playwright.sync_api import sync_playwright

ESPERA = float(sys.argv[1]) if len(sys.argv) > 1 else 120.0
URL = ('https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66'
       '&modo=livre&auto=1&v=%d' % int(time.time()))

etapas, avisos, erros = [], [], []
t0 = time.time()


def loga(m):
    dt = time.time() - t0
    txt = m.text
    if txt.startswith('[3D]'):
        etapas.append((round(dt, 2), txt))
    elif m.type in ('error', 'warning') and 'GPU stall' not in txt:
        erros.append((round(dt, 2), txt[:160]))


with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
                                  '--disable-gpu-sandbox', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 720, 'height': 405}, device_scale_factor=1)
    pg.on('console', loga)
    pg.on('pageerror', lambda e: erros.append((round(time.time() - t0, 2), 'pageerror: %s' % e)))
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    t_html = time.time() - t0
    # o tempo do HTML até aqui é a interface fora do 3D (é o que o dono vê primeiro)
    try:
        pg.evaluate('''() => { try { window.__pediuJogo = true; } catch (e) {}
            if (window.Jogo && Jogo.estado() === 'parado' && Jogo.carrega) Jogo.carrega(); }''')
    except Exception as exc:
        avisos.append('arranque: %s' % exc)
    t_pedido = time.time() - t0

    pronto = None
    while time.time() - t0 < ESPERA:
        try:
            e = pg.evaluate('''() => { const j = (window.__jogo && window.__jogo.diag) ? window.__jogo.diag() : null;
                return { carga: !!document.getElementById('carga-tela'), estado: j && j.estado,
                         etapa: window.__bootEtapa || null, pronto: window.__pronto || null,
                         fps: (window.__jogo && window.__jogo.estado) ? (window.__jogo.estado().fps || null) : null }; }''')
            if (not e['carga']) and e['estado'] == 'corrida':
                pronto = round(time.time() - t0, 2)
                break
        except Exception:
            pass
        pg.wait_for_timeout(250)
    fim = pg.evaluate('''() => ({ etapa: window.__bootEtapa || null,
        recursos: (performance.getEntriesByType('resource') || []).length,
        bytes: Math.round((performance.getEntriesByType('resource') || [])
          .reduce(function (s, r) { return s + (r.transferSize || 0); }, 0) / 1024),
        maiores: (performance.getEntriesByType('resource') || [])
          .map(function (r) { return { u: r.name.split('/').pop().slice(0, 42),
                   kb: Math.round((r.transferSize || 0) / 1024),
                   ms: Math.round(r.duration), inicio: Math.round(r.startTime) }; })
          .sort(function (a, b) { return b.ms - a.ms; }).slice(0, 10) }))''')
    nav.close()

print(json.dumps({'html_s': round(t_html, 2), 'pedido_s': round(t_pedido, 2),
                  'jogavel_s': pronto, 'url': URL,
                  'etapas': etapas, 'recursos': fim, 'erros': erros[:8], 'avisos': avisos},
                 indent=1, ensure_ascii=False))
