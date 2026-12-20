"""Quem cobre a tela do rival? Lista meshes grandes/perto da camera."""
import json, os
from playwright.sync_api import sync_playwright

URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/antigo.html")

PROBE = """() => {
  const S = window.MOTO4.cena(), C = window.MOTO4.camera();
  const T = window.THREE;
  const cp = C.position.clone();
  const out = [];
  const fr = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse));
  S.traverse(o => {
    if (!o.isMesh) return;
    o.updateWorldMatrix(true, false);
    const bb = new T.Box3().setFromObject(o);
    const d = bb.getCenter(new T.Vector3()).distanceTo(cp);
    const sz = bb.getSize(new T.Vector3());
    if (d > 60) return;
    const vis = o.visible && (o.parent ? o.parent.visible : true);
    out.push({nome: o.name || '-', pai: (o.parent && o.parent.name) || '-',
              tipo: o.geometry.type, d: +d.toFixed(1),
              sz: [sz.x, sz.y, sz.z].map(v => +v.toFixed(1)),
              cor: (o.material && o.material.color) ? o.material.color.getHexString() : '?',
              vis: vis});
  });
  out.sort((a, b) => b.sz[0] * b.sz[1] * b.sz[2] - a.sz[0] * a.sz[1] * a.sz[2]);
  return {cam: [cp.x, cp.y, cp.z].map(v => +v.toFixed(1)), perto: out.slice(0, 12)};
}"""

with sync_playwright() as pw:
    br = pw.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
    p = br.new_context(viewport={"width": 1280, "height": 720}).new_page()
    p.goto(URL, wait_until="domcontentloaded", timeout=60000)
    p.wait_for_timeout(8000)
    p.click("text=MODO MOTO")
    p.wait_for_timeout(5000)
    r = p.evaluate(PROBE)
    print("camera:", r["cam"])
    for o in r["perto"]:
        print(o)
    p.screenshot(path="/tmp/probe2.png")
    br.close()
