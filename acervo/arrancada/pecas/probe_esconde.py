"""Acha QUAL grupo 3D desenha a cunha escura do canto (sem chutar).

Carrega a pista livre UMA vez, tira um print base, e depois esconde um grupo por
vez (filhos de Pista.grupo e da cena), medindo em cada print a fração de pixels
escuros no quadrante superior direito. O grupo que apaga a mancha é o culpado.

Uso: python probe_esconde.py [espera] [dirigir]
"""
import sys, json, time, io
from playwright.sync_api import sync_playwright
from PIL import Image

ESPERA = float(sys.argv[1]) if len(sys.argv) > 1 else 120.0
DIRIGIR = float(sys.argv[2]) if len(sys.argv) > 2 else 10.0
URL = ('https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66'
       '&modo=livre&auto=1&dirigir=' + ('1' if DIRIGIR > 0 else '0') + '&v=%d' % int(time.time()))

# conta pixels quase pretos no quadrante superior direito (onde a mancha aparece)
def escuros(png_bytes):
    im = Image.open(io.BytesIO(png_bytes)).convert('RGB')
    w, h = im.size
    rec = im.crop((int(w * 0.62), 0, w, int(h * 0.55)))
    px = list(rec.getdata())
    n = sum(1 for r, g, b in px if r < 40 and g < 40 and b < 40)
    return round(100.0 * n / max(1, len(px)), 2)


JS_LISTA = r'''() => {
  const cena = window.__cena, Pista = window.Pista;
  const out = [];
  const alvos = [];
  if (Pista && Pista.grupo) Pista.grupo.children.forEach(function (c, i) { alvos.push(c); });
  cena.children.forEach(function (c) { if (alvos.indexOf(c) < 0) alvos.push(c); });
  alvos.forEach(function (c, i) {
    const T = window.THREE; const b = new T.Box3().setFromObject(c);
    const mat = c.children && c.children[0] && c.children[0].material;
    out.push({ i: i, nome: c.name || (c.type + '_' + i), tipo: c.type,
      filhos: c.children.length, vis: c.visible,
      cor: (mat && mat.color) ? '#' + mat.color.getHexString() : null,
      bboxY: [+b.min.y.toFixed(1), +b.max.y.toFixed(1)],
      bboxZ: [+b.min.z.toFixed(1), +b.max.z.toFixed(1)],
      bboxX: [+b.min.x.toFixed(0), +b.max.x.toFixed(0)] });
  });
  window.__alvos = alvos;
  return out;
}'''


def aguarda(pg, t_total):
    t = time.time()
    while time.time() - t < t_total:
        try:
            e = pg.evaluate('''() => { const j = (window.__jogo && window.__jogo.diag) ? window.__jogo.diag() : null;
                return { carga: !!document.getElementById('carga-tela'), estado: j && j.estado }; }''')
            if (not e['carga']) and e['estado'] == 'corrida':
                return True
        except Exception:
            pass
        pg.wait_for_timeout(300)
    return False


with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
                                  '--disable-gpu-sandbox', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 720, 'height': 405}, device_scale_factor=1)
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    pg.evaluate('''() => { var h = document.getElementById('hub'); if (h) h.style.display = 'none';
        var g = document.getElementById('garagem'); if (g) g.classList.remove('on');
        try { window.__pediuJogo = true; } catch (e) {}
        if (window.Jogo && Jogo.estado() === 'parado' && Jogo.carrega) Jogo.carrega(); }''')
    ok = aguarda(pg, ESPERA)
    pg.wait_for_timeout(int(DIRIGIR * 1000))
    # congela o carro pra o enquadramento não mudar entre os testes
    pg.evaluate('''() => { try { window.__trava = 1; } catch (e) {}
        var L = window.__LIVRE; }''')
    base = pg.screenshot(path='/root/arrancada/pecas/esconde_00_base.png', timeout=12000)
    registro = [{'i': 'BASE', 'nome': '(nada escondido)', 'escuros_pct': escuros(base)}]
    lista = pg.evaluate(JS_LISTA)
    for item in lista:
        # luz não desenha nada e Sprite é billboard do público: fora do teste
        if item['filhos'] == 0 and (item['nome'].startswith('Mesh') or
                                    item['nome'].startswith('Light') or
                                    item['nome'].startswith('Hemisphere') or
                                    item['nome'].startswith('Directional') or
                                    item['nome'].startswith('Ambient') or
                                    item['nome'].startswith('Sprite')):
            continue
        try:
            pg.evaluate('(i) => { window.__alvos[i].visible = false; }', item['i'])
            pg.wait_for_timeout(350)
            shot = pg.screenshot(timeout=12000)
            pct = escuros(shot)
            pos = pg.evaluate('''() => { const s = (window.__jogo && window.__jogo.estado) ? window.__jogo.estado() : null;
                return { x: s && s.carro ? +s.carro.x.toFixed(1) : null,
                         cam: window.__camera ? [+window.__camera.position.x.toFixed(1),
                              +window.__camera.position.y.toFixed(1)] : null }; }''')
            registro.append(dict(item, escuros_pct=pct, frame=pos))
            pg.evaluate('(i) => { window.__alvos[i].visible = true; }', item['i'])
        except Exception as exc:
            registro.append(dict(item, erro=str(exc)[:80]))
    nav.close()

base_pct = registro[0]['escuros_pct']
for r in registro:
    d = r.get('escuros_pct')
    if d is None:
        print('%-4s %-14s ERRO %s' % (r['i'], r['nome'][:14], r.get('erro')))
        continue
    marca = '  <<< APAGA A MANCHA' if d < base_pct - 1.0 else ''
    print('%-4s %-16s filhos=%-3s y=%-13s z=%-13s cor=%-8s escuros=%5s%%%s' % (
        r['i'], r['nome'][:16], r.get('filhos'), str(r.get('bboxY')), str(r.get('bboxZ')),
        str(r.get('cor')), d, marca))
print('\nBASE escuros no canto: %s%%' % base_pct)
json.dump(registro, open('/root/arrancada/pecas/esconde.json', 'w'), indent=1, ensure_ascii=False)
