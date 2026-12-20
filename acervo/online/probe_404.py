"""Lista 404s e recursos que falharam na pagina do modo moto."""
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/antigo.html")
falhas = []

with sync_playwright() as pw:
    br = pw.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
    p = br.new_context(viewport={"width": 1280, "height": 720}).new_page()
    p.on("response", lambda r: falhas.append((r.status, r.url)) if r.status >= 400 else None)
    p.on("requestfailed", lambda r: falhas.append(("FAIL", r.url)))
    p.goto(URL, wait_until="domcontentloaded", timeout=60000)
    p.wait_for_timeout(8000)
    p.click("text=MODO MOTO")
    p.wait_for_timeout(6000)
    print("== falhas ==")
    for s, u in falhas[:25]:
        print(s, u)
    # objetos da cena: projeta a caixa na tela e mede cobertura
    cob = p.evaluate("""() => {
      const S = window.MOTO4.cena(), C = window.MOTO4.camera(), T = window.THREE;
      const out = [];
      S.traverse(o => {
        if (!o.isMesh) return;
        const bb = new T.Box3().setFromObject(o);
        if (!isFinite(bb.min.x)) return;
        const v = [];
        for (const sx of [bb.min.x, bb.max.x]) for (const sy of [bb.min.y, bb.max.y]) for (const sz of [bb.min.z, bb.max.z]) {
          const q = new T.Vector3(sx, sy, sz).project(C);
          v.push(q);
        }
        const xs = v.map(q => q.x), ys = v.map(q => q.y);
        const w = (Math.max(...xs) - Math.min(...xs)) / 2, h = (Math.max(...ys) - Math.min(...ys)) / 2;
        const cov = w * h;
        if (cov > 0.05) out.push({tipo: o.geometry.type, cov: +cov.toFixed(2),
          cor: o.material && o.material.color ? o.material.color.getHexString() : '?',
          mat: o.material && o.material.type, y: +bb.getCenter(new T.Vector3()).y.toFixed(1),
          x: +bb.getCenter(new T.Vector3()).x.toFixed(1), z: +bb.getCenter(new T.Vector3()).z.toFixed(1),
          vis: o.visible, pai: o.parent ? (o.parent.name || o.parent.type) : '-'});
      });
      out.sort((a, b) => b.cov - a.cov);
      return out.slice(0, 8);
    }""")
    print("== cobertura na tela ==")
    for o in cob:
        print(o)
    br.close()
