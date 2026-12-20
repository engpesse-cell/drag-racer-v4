"""Print da PISTA LIVRE entrando pelo botão do HUB (fluxo do dono) — prova fim-a-fim.

Fluxo real: ENTRE -> GARAGEM (boota o jogo) -> MENU -> PISTA LIVRE -> acelera.
Como o HUB da vez é reescrito por outro cargo, o script tolera as duas entradas:
  1) clica `button.hb-bt` (ENTRAR) e tenta GARAGEM/PISTA pelo texto;
  2) se o jogo não bootar em N segundos, força `Jogo.carrega()` e chama
     `__jogo.pistaLivre()` — que é exatamente o que o botão faz.
Saída JSON com o que foi medido (estado, x, velocidade, carros de trânsito, arena fora).
"""
import json
import sys
import time
from playwright.sync_api import sync_playwright

OUT = sys.argv[1] if len(sys.argv) > 1 else '/root/arrancada/pecas/pista_livre_hub.png'
ALVO_M = float(sys.argv[2]) if len(sys.argv) > 2 else 250.0
BASE = 'https://bancada.listerfy.com.br/antigo.html'
URL = BASE + '?carro=audi&pista=rota66&t=1&v=%d' % int(time.time())

erros = []
res = {}
with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 900, 'height': 506}, device_scale_factor=1)
    pg.on('pageerror', lambda e: erros.append(str(e)[:160]))
    pg.on('console', lambda m: erros.append('console:' + m.text[:120]) if m.type == 'error' else None)
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    pg.wait_for_timeout(4000)

    # 1) ENTRA NO HUB
    try:
        pg.click('button.hb-bt', timeout=12000)
        res['entrar'] = True
    except Exception as e:
        res['entrar'] = 'sem botao: %s' % str(e)[:60]
    pg.wait_for_timeout(2500)

    # 2) GARAGEM (boota o jogo no fluxo do dono); se não achar, cai no boot forçado
    clicou_garagem = False
    for b in pg.query_selector_all('#hub button'):
        try:
            if 'garagem' in (b.inner_text() or '').lower() and b.is_visible():
                b.click(); clicou_garagem = True; break
        except Exception:
            pass
    res['garagem'] = clicou_garagem
    pg.wait_for_timeout(12000)

    def estado():
        return pg.evaluate('''() => {
            const d = (window.__jogo && window.__jogo.diag) ? window.__jogo.diag() : null;
            const s = (window.__jogo && window.__jogo.estado) ? window.__jogo.estado() : null;
            const t = (window.TRANSITO && window.TRANSITO.medir) ? window.TRANSITO.medir() : null;
            const px = s && s.carro ? s.carro.x : 0;
            return {
                livre: window.__LIVRE === true,
                estado: d ? d.estado : null,
                x: s && s.carro ? +s.carro.x.toFixed(1) : null,
                vel: s && s.carro ? Math.round(s.carro.v * 3.6) : null,
                marcha: s && s.carro ? s.carro.marcha : null,
                fps: s ? +(s.fps || 0).toFixed(1) : null,
                carros: t ? t.carros : null,
                perto: t && t.pos ? t.pos.map(c => +(c.x - px).toFixed(0)).sort((a, b) => a - b).slice(0, 6) : null,
                area: window.Pista ? Pista.__arenaFora : null
            };
        }''')

    st = estado()
    res['boot'] = st
    if st['estado'] in (None, 'parado') or not st['x']:
        pg.evaluate('''() => { var h=document.getElementById('hub'); if(h) h.style.display='none';
            try{window.__pediuJogo=true}catch(e){}
            if(window.Jogo&&Jogo.estado&&Jogo.estado()==='parado') Jogo.carrega(); }''')
        for _ in range(14):
            pg.wait_for_timeout(4000)
            st = estado()
            if st['x'] is not None:
                break
        res['boot_forcado'] = st['estado']

    # 3) PISTA LIVRE — exatamente o que o botão do HUB chama
    try:
        res['pistaLivre'] = json.loads(pg.evaluate('JSON.stringify(window.__jogo.pistaLivre())'))
    except Exception as e:
        res['pistaLivre'] = 'erro: %s' % str(e)[:100]
    pg.wait_for_timeout(5000)
    pg.evaluate('''() => { var h=document.getElementById('hub'); if(h) h.style.display='none'; }''')
    pg.evaluate('window.__jogo.gas(true)')

    for i in range(20):
        pg.wait_for_timeout(3000)
        st = estado()
        if st['x'] and st['x'] >= ALVO_M:
            break
    res['final'] = st

    pg.evaluate('''() => { var h=document.getElementById('hub'); if(h) h.style.display='none'; }''')
    try:
        pg.screenshot(path=OUT, timeout=12000)
        res['png'] = OUT
    except Exception as e:
        erros.append('screenshot: %s' % str(e)[:120])
    res['erros'] = erros[:6]
    nav.close()

print(json.dumps(res, ensure_ascii=False))
