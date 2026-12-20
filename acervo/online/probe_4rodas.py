"""Prova medida de rodas e pecas de um carro: quantas rodas, quais pecas, 4 vistas."""
import asyncio
import base64
import json
import os
import sys

from playwright.async_api import async_playwright

OUT = os.path.dirname(os.path.abspath(__file__)) + "/qa"
os.makedirs(OUT, exist_ok=True)
BASE = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro="

MEDE = r"""
() => {
  const T = window.THREE;
  const sc0 = window.__cena;
  if (!sc0) return {erro: 'sem __cena'};
  const w0 = sc0.getObjectByName('roda_di') || sc0.getObjectByName('roda_te');
  if (!w0) return {erro: 'sem nenhuma roda_* em cena'};
  const carro = w0.parent;

  const caixa = new T.Box3();
  let nCarro = 0, tris = 0;
  carro.traverse(n => {
    if (!n.isMesh) return;
    const bb = new T.Box3().setFromObject(n);
    const ss = bb.getSize(new T.Vector3());
    if (ss.x > 20 || ss.z > 20) return;
    caixa.union(bb); nCarro++;
    tris += (n.geometry.index ? n.geometry.index.count : n.geometry.attributes.position.count) / 3;
  });

  const rodas = [];
  carro.children.forEach(g => {
    if (!/^roda_/.test(g.name)) return;
    const pecas = []; let tri = 0;
    g.traverse(n => {
      if (!n.isMesh) return;
      pecas.push(n.name);
      tri += (n.geometry.index ? n.geometry.index.count : n.geometry.attributes.position.count) / 3;
    });
    const bb = new T.Box3().setFromObject(g);
    const s = bb.getSize(new T.Vector3());
    rodas.push({nome: g.name, pecas: pecas, tris: Math.round(tri),
                pos: [+g.position.x.toFixed(3), +g.position.y.toFixed(3), +g.position.z.toFixed(3)],
                raio: +(Math.max(s.y, s.z) / 2).toFixed(3),
                meta: g.userData.roda ? {raio: g.userData.roda.raio, nome: g.userData.roda.nome,
                                         largura: g.userData.roda.largura} : null});
  });

  // 4 vistas: clone do carro numa cena propria (a camera do jogo e sobrescrita pelo laco)
  const cl = carro.clone(true);
  const fora = [];
  cl.traverse(n => {
    if (!n.isMesh) return;
    const bb = new T.Box3().setFromObject(n);
    const s = bb.getSize(new T.Vector3());
    if (s.x > 9 || s.z > 9) fora.push(n);
  });
  fora.forEach(n => n.parent && n.parent.remove(n));
  const sc = new T.Scene(); sc.background = new T.Color(0x1b1e23); sc.add(cl);
  const c = new T.Box3().setFromObject(cl).getCenter(new T.Vector3());
  sc.add(new T.HemisphereLight(0xffffff, 0x35393f, 2.4));
  const d1 = new T.DirectionalLight(0xffffff, 2.6); d1.position.set(7, 9, 5); sc.add(d1);
  const d2 = new T.DirectionalLight(0xffffff, 1.2); d2.position.set(-7, 5, -6); sc.add(d2);
  const cam = new T.PerspectiveCamera(36, 900 / 560, 0.1, 300);
  const rend = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true});
  rend.setSize(900, 560); rend.setPixelRatio(1);
  const vistas = {};
  [['fl', 1, 1], ['fr', -1, 1], ['rl', 1, -1], ['rr', -1, -1]].forEach(v => {
    cam.position.set(c.x + v[1] * 5.6, c.y + 2.3, c.z + v[2] * 5.6);
    cam.lookAt(c);
    rend.render(sc, cam);
    vistas[v[0]] = rend.domElement.toDataURL('image/png');
  });

  const tam = caixa.getSize(new T.Vector3());
  return {rodas: rodas, qtd: rodas.length, malhas: nCarro, tris: Math.round(tris),
          carro: {comp: +tam.z.toFixed(2), larg: +tam.x.toFixed(2), alt: +tam.y.toFixed(2),
                  yMin: +caixa.min.y.toFixed(3)},
          modulares: window.__rodasModulares || null,
          pecasCaidas: window.__pecasCaidas || 0, vistas: vistas};
}
"""


async def um(pg, carro, logs):
    await pg.goto(BASE + carro, wait_until="domcontentloaded", timeout=90000)
    await pg.wait_for_function(
        "() => window.__cena && (window.__cena.getObjectByName('roda_di') || "
        "window.__cena.getObjectByName('roda_te'))",
        timeout=180000)
    await pg.wait_for_timeout(4000)
    d = await pg.evaluate(MEDE)
    print("### " + carro)
    print(json.dumps({k: v for k, v in d.items() if k != "vistas"}, indent=1, ensure_ascii=False))
    for k, url in (d.get("vistas") or {}).items():
        p = "%s/%s_%s.png" % (OUT, carro, k)
        with open(p, "wb") as f:
            f.write(base64.b64decode(url.split(",")[1]))
        print("  vista " + p)
    print("  log:", [l for l in logs if "RODA" in l or "ERRO" in l][-6:])


async def main():
    carros = sys.argv[1:] or ["ferrari"]
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await br.new_page(viewport={"width": 900, "height": 560})
        logs = []
        pg.on("console", lambda m: logs.append(m.text))
        for c in carros:
            logs.clear()
            try:
                await um(pg, c, logs)
            except Exception as e:
                print("### %s ERRO %s" % (c, str(e)[:300]))
        await br.close()


asyncio.run(main())
