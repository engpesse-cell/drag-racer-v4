
import json, time
from playwright.sync_api import sync_playwright
URL = ("https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66"
       "&modo=livre&auto=1&dirigir=1")
out = {"erros": []}
JS = """
() => {
  const T = window.__T || window.THREE, cena = window.__cena;
  if (!cena) return {erro:'sem cena'};
  const cam = window.__camera;
  if (!cam) return {erro:'sem camera'};
  const rc = new T.Raycaster(), alvos = [];
  for (let ix = -0.9; ix <= 0.951; ix += 0.15) {
    for (let iy = 0.05; iy <= 0.91; iy += 0.15) {
      rc.setFromCamera(new T.Vector2(ix, iy), cam);
      const hs = rc.intersectObjects(cena.children, true);
      for (const h of hs) {
        const m = h.object.material || {};
        alvos.push({ndc:[+ix.toFixed(2), +iy.toFixed(2)], d:+h.distance.toFixed(1),
          nome:(h.object.name || h.object.type) + '', pai:(h.object.parent && h.object.parent.name) || '',
          cor: m.color ? '#'+m.color.getHexString() : '?', inst: !!h.object.isInstancedMesh, map: !!m.map,
          pos: [+h.point.x.toFixed(0), +h.point.y.toFixed(2), +h.point.z.toFixed(1)]});
      }
    }
  }
  return {cam: cam.position.toArray().map(v=>+v.toFixed(1)), n: alvos.length, alvos: alvos.slice(0,80)};
}
"""
with sync_playwright() as pw:
    br = pw.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
    pg = br.new_page(viewport={"width":720,"height":405})
    pg.on("pageerror", lambda e: out["erros"].append(str(e)[:160]))
    pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
    pg.wait_for_timeout(2500)
    t0 = time.time()
    try:
        pg.evaluate("window.Jogo && window.Jogo.carrega && window.Jogo.carrega()")
    except Exception as e:
        out["erros"].append("carrega: %s" % str(e)[:120])
    while time.time()-t0 < 120:
        try:
            if pg.evaluate("!!window.__cena"): break
        except Exception: pass
        pg.wait_for_timeout(500)
    out["boot_s"] = round(time.time()-t0, 2)
    out["passo"] = pg.evaluate("window.__bootEtapa || null")
    pg.wait_for_timeout(25000)
    pg.screenshot(path="/root/arrancada/pecas/frame_sonda.png", timeout=25000)
    out["raio"] = pg.evaluate(JS)
    br.close()
json.dump(out, open('/root/arrancada/pecas/grade4.json','w'), ensure_ascii=False)
print('gravado', out.get('boot_s'), out.get('passo'))
