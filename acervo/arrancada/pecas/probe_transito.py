"""Qual instancia do corpo do transito esta' em cima da camera (item 1).

Medido antes:
  - esconder o grupo `transito` zera o preto da cunha (16800 -> 0);
  - dentro do grupo, so' o filho 6.0 (Mesh instanciado do corpo) explica isso.
Agora: ler a matriz de cada instancia, decompor a posicao e medir a distancia
ate a camera. Se alguma estiver a poucos metros, e' ela que pinta o canto.
"""
import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66&modo=livre&auto=1&dirigir=0"

KICK = """() => {
  var h = document.getElementById('hub'); if (h) h.style.display = 'none';
  var g = document.getElementById('garagem'); if (g) g.classList.remove('on');
  if (window.Jogo && Jogo.carrega) { try { Jogo.carrega(); } catch (e) {} }
  return true;
}"""

ESTADO = """() => { try { return window.__jogo.diag().estado; } catch (e) { return null; } }"""

DUMP = """() => {
  var sc = window.__cena, T = window.__T, cam = window.__camera;
  var out = {cam: null, filhos: [], inst: [], medir: null};
  var f1 = function (v) { var n = Number(v); return isFinite(n) ? +n.toFixed(2) : null; };
  if (!sc) { out.erro = 'sem cena'; return out; }
  if (cam && cam.getWorldPosition) { try {
      var p = cam.getWorldPosition(new T.Vector3());
      out.cam = [f1(p.x), f1(p.y), f1(p.z)]; } catch (e) { out.erroCam = String(e); } }
  var tr = null;
  sc.children.forEach(function (o) { if (o.name === 'transito') tr = o; });
  if (!tr) { out.erro = 'sem transito'; return out; }
  out.grupoVisivel = tr.visible;
  out.qtdFilhos = tr.children.length;
  tr.children.forEach(function (f, k) {
    var mat = f.material || null;
    out.filhos.push({k: k, tipo: f.type, count: f.count || 0, visivel: f.visible,
                     temGetMatrixAt: typeof f.getMatrixAt === 'function',
                     mat: mat ? {tipo: mat.type,
                        cor: mat.color && mat.color.getHexString ? '#' + mat.color.getHexString() : null,
                        temMapa: !!mat.map, vertex: !!mat.vertexColors} : null,
                     temInstanceColor: !!f.instanceColor});
  });
  var corpo = tr.children[0];
  if (!corpo || typeof corpo.getMatrixAt !== 'function') { out.erroCorpo = 'filho 0 nao e InstancedMesh'; return out; }
  var m = new T.Matrix4(), pos = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
  var alvo = (out.cam && out.cam[0] !== null) ? new T.Vector3(out.cam[0], out.cam[1], out.cam[2]) : null;
  var n = Math.min(corpo.count || 0, 40);
  for (var i = 0; i < n; i++) {
    try {
      corpo.getMatrixAt(i, m); m.decompose(pos, q, s);
      var cor = null;
      if (corpo.instanceColor && corpo.getColorAt) { var c = new T.Color(); corpo.getColorAt(i, c); cor = '#' + c.getHexString(); }
      out.inst.push({i: i, pos: [f1(pos.x), f1(pos.y), f1(pos.z)], esc: [f1(s.x), f1(s.y), f1(s.z)],
                     dist: alvo ? f1(pos.distanceTo(alvo)) : null, cor: cor});
    } catch (e) { out.inst.push({i: i, erro: String(e)}); }
  }
  out.inst.sort(function (a, b) { return (a.dist === null ? 1e9 : a.dist) - (b.dist === null ? 1e9 : b.dist); });
  try { out.medir = window.TRANSITO.medir(); } catch (e) { out.medir = String(e); }
  return out;
}"""


async def main():
    out = {}
    async with async_playwright() as pw:
        br = await pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await br.new_page(viewport={'width': 720, 'height': 405})
        await pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
        await pg.evaluate(KICK)
        est = None
        for _ in range(70):
            await pg.wait_for_timeout(2000)
            est = await pg.evaluate(ESTADO)
            if est == 'corrida':
                break
        out['estado'] = est
        await pg.wait_for_timeout(4000)
        out = dict(out, **(await pg.evaluate(DUMP)))
        await pg.screenshot(path='transito_base.png')
        json.dump(out, open('transito.json', 'w'), ensure_ascii=False, indent=1)
        await br.close()


asyncio.run(main())
print('FIM')
