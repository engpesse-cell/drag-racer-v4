"""Raio na área preta: o que está lá?"""
import os, json
from playwright.sync_api import sync_playwright

URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/antigo.html")
JS = """() => {
  const S = window.MOTO4.cena(), C = window.MOTO4.camera(), T = window.THREE;
  const rc = new T.Raycaster();
  const pts = [[0.40, 0.58], [0.75, 0.30], [0.10, 0.70], [0.0, 0.0]];
  const out = [];
  for (const [x, y] of pts) {
    rc.setFromCamera(new T.Vector2(x, y), C);
    const hits = rc.intersectObjects(S.children, true).slice(0, 3).map(h => ({
      geo: h.object.geometry.type,
      cor: h.object.material && h.object.material.color ? h.object.material.color.getHexString() : '?',
      mat: h.object.material && h.object.material.type,
      dist: +h.distance.toFixed(2),
      pos: [+h.point.x.toFixed(1), +h.point.y.toFixed(1), +h.point.z.toFixed(1)],
      pai: h.object.parent ? (h.object.parent.name || h.object.parent.type) : '-',
      escala: [h.object.scale.x, h.object.scale.y, h.object.scale.z],
      lado: h.object.material ? h.object.material.side : '?'
    }));
    out.push({ndc: [x, y], hits: hits});
  }
  return out;
}"""

with sync_playwright() as pw:
    br = pw.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
    p = br.new_context(viewport={"width": 1280, "height": 720}).new_page()
    p.goto(URL, wait_until="domcontentloaded", timeout=60000)
    p.wait_for_timeout(7000)
    p.click("text=MODO MOTO")
    p.wait_for_timeout(4000)
    print(json.dumps(p.evaluate(JS), indent=1, ensure_ascii=False))
    br.close()
