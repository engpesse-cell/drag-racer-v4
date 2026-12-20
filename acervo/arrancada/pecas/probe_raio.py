"""Aponta para a mancha: raycast do centro da câmera até o canto superior direito.

Mede, e não chuta: em vez de listar objetos e adivinhar qual aparece, joga um raio
por vários pontos da tela (incluindo o canto onde o print de 21/11 mostrou a cunha
escura) e responde QUAL malha está lá — nome, cor, material e distância.
"""
import sys, json, time
from playwright.sync_api import sync_playwright

ESPERA = float(sys.argv[1]) if len(sys.argv) > 1 else 90.0
DIRIGIR = float(sys.argv[2]) if len(sys.argv) > 2 else 20.0
URL = ('https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66'
       '&modo=livre&auto=1&dirigir=1&v=%d' % int(time.time()))

JS = r'''() => {
  const T = window.THREE, cena = window.__cena, cam = window.__camera;
  if (!T || !cena || !cam) return { erro: 'sem cena/camera' };
  cam.updateMatrixWorld(); cena.updateMatrixWorld(true);
  const rc = new T.Raycaster();
  const pontos = [];
  // amostra em grade fina do terço de cima / lado direito + os 4 cantos
  [0.55,0.65,0.75,0.85,0.95].forEach(function(y){
    [0.35,0.5,0.65,0.8,0.95].forEach(function(x){ pontos.push([x,y]); });
  });
  pontos.push([0.9,0.62]); pontos.push([0.75,0.8]); pontos.push([0.05,0.9]);
  const achados = {};
  pontos.forEach(function(nd){
    rc.setFromCamera(new T.Vector2(nd[0]*2-1, nd[1]*2-1), cam);
    const hits = rc.intersectObjects(cena.children, true);
    for (const h of hits) {
      let o = h.object;
      // ignora o próprio carro e a pista de asfalto pintado (chão)
      let p = o, vis = true;
      while (p) { if (p.visible === false) { vis = false; } p = p.parent; }
      if (!vis) continue;
      const mat = [].concat(o.material || [])[0];
      const k = (o.name || '(sem-nome)') + '|' + ((o.parent && o.parent.name) || '') + '|' +
                (mat && mat.color ? mat.color.getHexString() : '');
      if (!achados[k]) achados[k] = { nome: o.name || '(sem-nome)', pai: (o.parent && o.parent.name) || '',
        cor: mat && mat.color ? '#' + mat.color.getHexString() : null, mat: mat ? mat.type : null,
        temMapa: !!(mat && mat.map), n: 0, ndc: nd, dist: +h.distance.toFixed(1),
        pos: [+o.position.x.toFixed(1), +o.position.y.toFixed(1), +o.position.z.toFixed(1)],
        bbox: (function(){ const b = new T.Box3().setFromObject(o);
          return [+b.min.y.toFixed(1), +b.max.y.toFixed(1), +b.min.z.toFixed(1), +b.max.z.toFixed(1)]; })() };
      achados[k].n++;
      break; // primeira malha visível naquele ponto
    }
  });
  const lista = Object.values(achados).sort((a,b)=>b.n-a.n);
  return { cam: [+cam.position.x.toFixed(1), +cam.position.y.toFixed(1), +cam.position.z.toFixed(1)],
           pontos: pontos.length, batidas: lista.length, lista: lista.slice(0, 12),
           fps: (window.__jogo && window.__jogo.estado) ? window.__jogo.estado().fps : null };
}'''


def aguarda_jogavel(pg):
    t = time.time()
    while time.time() - t < ESPERA:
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
    try:
        pg.evaluate('''() => { var h = document.getElementById('hub'); if (h) h.style.display = 'none';
            try { window.__pediuJogo = true; } catch (e) {}
            if (window.Jogo && Jogo.estado() === 'parado' && Jogo.carrega) Jogo.carrega(); }''')
    except Exception as exc:
        print('aviso arranque:', exc)
    ok = aguarda_jogavel(pg)
    pg.wait_for_timeout(int(DIRIGIR * 1000))
    res = pg.evaluate(JS)
    try:
        pg.screenshot(path='/root/arrancada/pecas/raio_canto.png', timeout=9000)
    except Exception as e:
        print('print falhou:', e)
    nav.close()
print(json.dumps({'pronto': ok, 'res': res}, indent=1, ensure_ascii=False))
