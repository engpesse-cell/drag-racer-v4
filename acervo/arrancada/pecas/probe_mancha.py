"""Sonda da MANCHA ESCURA do modo livre (Rota 66).

Abre a pista livre, dirige alguns segundos e depois procura, entre os objetos
VISÍVEIS da cena, quais ocupam o canto superior direito do quadro (onde o print
de 21/11 mostrou uma cunha preta). Devolve nome, cor do material, posição no
mundo e a área projetada em tela — para esconder o objeto certo, por nome, em
vez de chutar.
"""
import sys, json, time
from playwright.sync_api import sync_playwright

ESPERA = float(sys.argv[1]) if len(sys.argv) > 1 else 90.0
DIRIGIR = float(sys.argv[2]) if len(sys.argv) > 2 else 8.0
URL = ('https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66'
       '&modo=livre&auto=1&dirigir=1&v=%d' % int(time.time()))

JS = r'''() => {
  const T = window.THREE, cena = window.__cena, cam = window.__camera;
  if (!T || !cena || !cam) return { erro: 'sem cena/camera', tres: !!T };
  cam.updateMatrixWorld(); cena.updateMatrixWorld(true);
  const v = new T.Vector3(), bb = new T.Box3(), out = [];
  const dentro = o => { let p = o; while (p) { if (p.visible === false) return false; p = p.parent; } return true; };
  cena.traverse(function (o) {
    if (!(o.isMesh || o.isInstancedMesh || o.isPoints)) return;
    if (!dentro(o)) return;
    bb.setFromObject(o);
    if (bb.isEmpty()) return;
    // 8 cantos -> NDC: pega a caixa na tela
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9, naFrente = 0;
    [[bb.min.x, bb.min.y, bb.min.z], [bb.min.x, bb.min.y, bb.max.z],
     [bb.min.x, bb.max.y, bb.min.z], [bb.min.x, bb.max.y, bb.max.z],
     [bb.max.x, bb.min.y, bb.min.z], [bb.max.x, bb.min.y, bb.max.z],
     [bb.max.x, bb.max.y, bb.min.z], [bb.max.x, bb.max.y, bb.max.z]].forEach(function (c) {
      v.set(c[0], c[1], c[2]).project(cam);
      if (v.z < 1) naFrente++;
      if (v.x < x0) x0 = v.x; if (v.x > x1) x1 = v.x;
      if (v.y < y0) y0 = v.y; if (v.y > y1) y1 = v.y;
    });
    if (!naFrente) return;
    // área em fração de tela, só a parte que cai no canto superior direito
    const ax0 = Math.max(x0, 0.0), ax1 = Math.min(x1, 1.0);
    const ay0 = Math.max(y0, 0.0), ay1 = Math.min(y1, 1.0);
    const areaCanto = Math.max(0, ax1 - ax0) * Math.max(0, ay1 - ay0);
    const areaTotal = Math.max(0, Math.min(x1, 1) - Math.max(x0, -1)) *
                      Math.max(0, Math.min(y1, 1) - Math.max(y0, -1));
    const mat = [].concat(o.material || [])[0];
    out.push({
      nome: o.name || '(sem nome)', pai: (o.parent && o.parent.name) || '',
      tipo: o.type, cor: mat && mat.color ? '#' + mat.color.getHexString() : null,
      basico: mat ? mat.type : null,
      pos: [+o.position.x.toFixed(1), +o.position.y.toFixed(1), +o.position.z.toFixed(1)],
      bboxZ: [+bb.min.z.toFixed(1), +bb.max.z.toFixed(1)],
      bboxY: [+bb.min.y.toFixed(1), +bb.max.y.toFixed(1)],
      areaCanto: +areaCanto.toFixed(4), areaTotal: +areaTotal.toFixed(3),
      inst: !!o.isInstancedMesh, count: o.count || 0,
      filhos: o.children.length
    });
  });
  out.sort((a, b) => b.areaCanto - a.areaCanto);
  return { cam: [+cam.position.x.toFixed(1), +cam.position.y.toFixed(1), +cam.position.z.toFixed(1)],
           total: out.length, canto: out.slice(0, 12),
           maiorTotal: out.slice().sort((a, b) => b.areaTotal - a.areaTotal).slice(0, 8) };
}'''

erros = []
with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
                                  '--disable-gpu-sandbox', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 720, 'height': 405}, device_scale_factor=1)
    pg.on('pageerror', lambda e: erros.append('pageerror: %s' % e))
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    try:
        pg.evaluate('''() => { var h = document.getElementById('hub'); if (h) h.style.display = 'none';
            try { window.__pediuJogo = true; } catch (e) {}
            if (window.Jogo && Jogo.estado() === 'parado' && Jogo.carrega) Jogo.carrega(); }''')
    except Exception as exc:
        print('aviso arranque:', exc)
    t0 = time.time(); ok = False
    while time.time() - t0 < ESPERA:
        try:
            e = pg.evaluate('''() => { const j = (window.__jogo && window.__jogo.diag) ? window.__jogo.diag() : null;
                return { carga: !!document.getElementById('carga-tela'), estado: j && j.estado }; }''')
            if (not e['carga']) and e['estado'] == 'corrida':
                ok = True; break
        except Exception:
            pass
        pg.wait_for_timeout(400)
    pg.wait_for_timeout(int(DIRIGIR * 1000))
    res = pg.evaluate(JS)
    nav.close()
print(json.dumps({'pronto': ok, 'url': URL, 'res': res, 'erros': erros[:4]},
                 indent=1, ensure_ascii=False))
