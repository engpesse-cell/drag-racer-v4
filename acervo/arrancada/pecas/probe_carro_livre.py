"""Sonda: por que o carro do jogador não fica pronto na pista livre?

Abre a página, escuta falhas de rede e erros, e devolve o traço de montagem do carro
(window.__carroTrace) + prontidão + última falha. Sem screenshot (o que interessa aqui é
o dado, não a imagem).
"""
import sys, json, time
from playwright.sync_api import sync_playwright

CARRO = sys.argv[1] if len(sys.argv) > 1 else 'audi'
MODO = sys.argv[2] if len(sys.argv) > 2 else 'livre'
URL = ('https://bancada.listerfy.com.br/antigo.html?carro=%s&pista=rota66%s&auto=1&v=%d'
       % (CARRO, ('&modo=livre' if MODO == 'livre' else ''), int(time.time())))

rede, erros = [], []
with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 720, 'height': 405})
    pg.on('requestfailed', lambda r: rede.append('FALHOU %s (%s)' % (r.url.split('/')[-1], r.failure)))
    pg.on('response', lambda r: rede.append('%d %s' % (r.status, r.url.split('/')[-1])) if r.status >= 400 else None)
    pg.on('pageerror', lambda e: erros.append('pageerror: %s' % str(e)[:200]))
    pg.on('console', lambda m: erros.append('%s: %s' % (m.type, m.text[:200]))
          if m.type == 'error' else None)
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    pg.wait_for_timeout(18000)
    dado = pg.evaluate('''() => ({
        livre: window.__LIVRE === true,
        pronto: window.__pronto || null,
        trace: window.__carroTrace || null,
        rodas: window.__rodasPivo || null,
        cena: (window.__jogo && __jogo.diag) ? __jogo.diag() : null
    })''')
    nav.close()

print(json.dumps({'url': URL, 'dado': dado, 'rede': rede[:14], 'erros': erros[:10]},
                 ensure_ascii=False, indent=1))
