"""Raycast cirurgico na cunha preta do canto superior direito (item 1, 21/11).

O print rota66_limpo.png mostra um triangulo preto puro de borda reta acima do
horizonte, colado na borda direita. Nao e sprite (grade anterior) e nao e enfeite
de DOM (elementFromPoint devolve CANVAS). Aqui a camera pergunta a cena, ponto por
ponto, QUEM esta naquele pixel: nome, cadeia de pais, material, cor, distancia.

Uso: python probe_cunha.py [espera_s] [dirigir_s]
"""
import sys, json, time
from playwright.sync_api import sync_playwright

ESPERA = float(sys.argv[1]) if len(sys.argv) > 1 else 150.0
DIRIGIR = float(sys.argv[2]) if len(sys.argv) > 2 else 12.0
OUT = '/root/arrancada/pecas/cunha.png'
URL = ('https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66'
       '&modo=livre&auto=1&dirigir=1&v=%d' % int(time.time()))

# pixels da cunha (canto sup. direito) + controles (ceu e chao)
PONTOS = [[690, 150], [700, 165], [710, 130], [665, 168], [675, 148],
          [300, 60], [300, 300], [60, 120]]

JS = r'''(pts) => {
  var T = window.__T, sc = window.__cena, cam = window.__camera;
  if (!T || !sc || !cam) return { erro: 'sem cena' };
  var c = document.querySelector('canvas');
  var W = c.clientWidth, H = c.clientHeight;
  var rc = new T.Raycaster();
  cam.updateMatrixWorld(true);
  sc.updateMatrixWorld(true);
  function cadeia(o) {
    var out = [], p = o, n = 0;
    while (p && n < 8) { out.push(p.name || p.type); p = p.parent; n++; }
    return out;
  }
  function mat(o) {
    var m = o.material;
    if (!m) return null;
    if (Array.isArray(m)) m = m[0];
    if (!m) return null;
    return { tipo: m.type, cor: m.color ? '#' + m.color.getHexString() : null,
             emissivo: m.emissive ? '#' + m.emissive.getHexString() : null,
             map: !!m.map, opacity: m.opacity, transparent: !!m.transparent,
             vertexColors: !!m.vertexColors, side: m.side };
  }
  var res = pts.map(function (pt) {
    var ndc = new T.Vector2((pt[0] / W) * 2 - 1, -((pt[1] / H) * 2 - 1));
    rc.setFromCamera(ndc, cam);
    var hits = rc.intersectObjects(sc.children, true);
    var h = hits.filter(function (x) { return x.object.visible; })[0];
    if (!h) return { xy: pt, nada: true, hits: hits.length };
    var o = h.object, d = { xy: pt, nome: o.name || '(sem nome)',
      pai: o.parent ? (o.parent.name || o.parent.type) : null,
      cadeia: cadeia(o), tipo: o.type, dist: +h.distance.toFixed(2),
      visivel: o.visible, inst: !!o.isInstancedMesh,
      instancia: (h.instanceId !== undefined && h.instanceId !== null) ? h.instanceId : null,
      ponto: [+h.point.x.toFixed(2), +h.point.y.toFixed(2), +h.point.z.toFixed(2)],
      mat: mat(o) };
    var bb = new T.Box3().setFromObject(o);
    if (isFinite(bb.min.x)) d.bbox = [[+bb.min.x.toFixed(1), +bb.min.y.toFixed(1), +bb.min.z.toFixed(1)],
                                      [+bb.max.x.toFixed(1), +bb.max.y.toFixed(1), +bb.max.z.toFixed(1)]];
    return d;
  });
  return { cam: [+cam.position.x.toFixed(1), +cam.position.y.toFixed(1), +cam.position.z.toFixed(1)],
           olhar: [+cam.rotation.x.toFixed(3), +cam.rotation.y.toFixed(3)],
           canvas: [W, H], pontos: res,
           filhosCena: sc.children.map(function (o) { return o.name || o.type; }),
           arenaFora: (window.Pista && window.Pista.__arenaFora) || null };
}'''

t0 = time.time()
with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
                                  '--disable-gpu-sandbox', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 720, 'height': 405}, device_scale_factor=1)
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    # A página abre no HUB e só monta o 3D quando alguém pede (decisão 17/11).
    # Sem este arranque a sonda fica sem cena para sempre — foi o que deu "sem cena".
    pg.evaluate('''() => { var h = document.getElementById('hub'); if (h) h.style.display = 'none';
        var g = document.getElementById('garagem'); if (g) g.classList.remove('on');
        try { window.__pediuJogo = true; } catch (e) {}
        if (window.Jogo && Jogo.estado() === 'parado' && Jogo.carrega) Jogo.carrega(); }''')
    pronto = None
    while time.time() - t0 < ESPERA:
        try:
            e = pg.evaluate('''() => { const j = (window.__jogo && window.__jogo.diag) ? window.__jogo.diag() : null;
                return { carga: !!document.getElementById('carga-tela'), estado: j && j.estado }; }''')
            if (not e['carga']) and e['estado'] == 'corrida':
                pronto = round(time.time() - t0, 2)
                break
        except Exception:
            pass
        pg.wait_for_timeout(250)
    pg.wait_for_timeout(int(DIRIGIR * 1000))
    try:
        out = pg.evaluate(JS, PONTOS)
    except Exception as e:
        out = {'erro': str(e)[:200]}
    try:
        out['etapas'] = pg.evaluate('() => window.__etapas || []')   # cronômetro do boot (item 2)
    except Exception:
        out['etapas'] = []
    try:
        pg.screenshot(path=OUT, timeout=9000)
    except Exception:
        pass
    nav.close()

out['jogavel_s'] = pronto
json.dump(out, open('/root/arrancada/pecas/cunha.json', 'w'), ensure_ascii=False, indent=1)
print("OK cunha.json")
