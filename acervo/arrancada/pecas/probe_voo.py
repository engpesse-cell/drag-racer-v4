"""Sonda: o que está VOANDO no céu do modo livre (objetos visíveis acima do chão).

Usada no print da Rota 66 (v=76) em que duas barras escuras apareciam no céu.
Saída: lista de objetos visíveis com caixa mínima acima de 1,5 m, com nome,
posição, tamanho e distância do jogador.
"""
import json, time
from playwright.sync_api import sync_playwright

URL = ('https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66'
       '&modo=livre&auto=1&dirigir=1&v=%d' % int(time.time()))

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
                                  '--disable-gpu-sandbox', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 720, 'height': 405}, device_scale_factor=1)
    erros = []
    pg.on('pageerror', lambda e: erros.append('pageerror: %s' % e))
    pg.on('console', lambda m: erros.append('console.%s: %s' % (m.type, m.text))
          if m.type == 'error' else None)
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    t0 = time.time()
    while time.time() - t0 < 130:
        st = pg.evaluate('''() => {
            const j = window.__jogo && window.__jogo.diag ? window.__jogo.diag() : null;
            return { carga: !!document.getElementById('carga-tela'), estado: j && j.estado,
                     cena: typeof window.__cena };
        }''')
        if not st['carga'] and st['estado'] == 'corrida' and st['cena'] != 'undefined':
            break
        pg.wait_for_timeout(700)
    pg.wait_for_timeout(12000)   # deixa andar: o que voa costuma aparecer em movimento

    out = pg.evaluate('''() => {
        const sc = window.__cena || (window.__jogo && window.__jogo.cena) || null;
        const cam = window.__camera;
        const px = (function () {
            const s = window.__jogo && window.__jogo.estado ? window.__jogo.estado() : null;
            return s && s.carro ? s.carro.x : 0;
        })();
        if (!sc) return { erro: 'sem cena' };
        const achados = [];
        sc.traverse(function (o) {
            if (!(o.isMesh || o.isInstancedMesh || o.isPoints)) return;
            if (!o.visible) return;
            let bb;
            try { bb = new THREE.Box3().setFromObject(o); } catch (e) { return; }
            if (bb.isEmpty()) return;
            const h = bb.max.y - bb.min.y, w = bb.max.x - bb.min.x;
            // "voando" = a base está acima de 1,5 m do chão
            if (bb.min.y < 1.5) return;
            if (h < 0.05 || w < 0.05) return;
            achados.push({
                nome: o.name || '(sem nome)',
                pai: (o.parent && o.parent.name) || '',
                inst: !!o.isInstancedMesh,
                y: +bb.min.y.toFixed(2),
                y2: +bb.max.y.toFixed(2),
                x: +((bb.min.x + bb.max.x) / 2).toFixed(1),
                dx: +(bb.min.x + bb.max.x) / 2 - px,
                z: +((bb.min.z + bb.max.z) / 2).toFixed(1),
                dim: [+(bb.max.x - bb.min.x).toFixed(1), +h.toFixed(1), +(bb.max.z - bb.min.z).toFixed(1)]
            });
        });
        achados.sort(function (a, b) { return b.y2 - a.y2; });
        return { px: +px.toFixed(1), total: achados.length, achados: achados.slice(0, 25) };
    }''')
    nav.close()

print(json.dumps({"out": out, "erros": erros[:8]}, indent=1, ensure_ascii=False))
