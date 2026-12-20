#!/usr/bin/env python3
import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/_qa_c1.html?f=cenario.js"
JS = """() => {
  const out = {pecas: [], cam: null};
  const c = window.__cam;
  out.cam = c ? [c.position.x, c.position.y, c.position.z] : 'sem __cam';
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  scene_r = null;
  // acha o cenario
  let alvo = null;
  document.title;
  // percorre a cena pelo renderer (hack: usa o __medir pra forcar render)
  return out;
}"""

JS2 = """() => {
  const res = [];
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  // percorre a cena global do jogo (a mesma que montamos)
  const sc = window.__sc;
  if (!sc) return {erro: 'sem __sc'};
  sc.traverse(o => {
    if (!o.isInstancedMesh) return;
    const img = o.material && o.material.map && o.material.map.image;
    if (!img) return;
    o.getMatrixAt(0, m); v.setFromMatrixPosition(m);
    const tex = o.material.map.image;
    const cnv = document.createElement('canvas');
    cnv.width = tex.width; cnv.height = tex.height;
    const g = cnv.getContext('2d'); g.drawImage(tex, 0, 0);
    const d = g.getImageData(0, 0, tex.width, tex.height).data;
    let op = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) op++;
    res.push({ tex: tex.width + 'x' + tex.height, visivel: o.visible, count: o.count,
               alphaTest: o.material.alphaTest, transparente: o.material.transparent,
               px_opacos_pct: +(100 * op / (d.length / 4)).toFixed(1),
               inst0: [+v.x.toFixed(1), +v.y.toFixed(2), +v.z.toFixed(2)] });
  });
  return res;
}"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width": 1400, "height": 1000})
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_function("() => window.__pronto === true || window.__erro", timeout=90000)
    print(json.dumps(pg.evaluate(JS2), ensure_ascii=False, indent=1))
    print("tela -25:", json.dumps(pg.evaluate("() => window.__tela(-25)"), ensure_ascii=False))
    b.close()
