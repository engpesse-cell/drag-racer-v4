
import json, time
from playwright.sync_api import sync_playwright
URL = ("https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66&modo=livre&auto=1&dirigir=1")
out = {}
JS = """
() => {
  const T = window.__T || window.THREE;
  const r = {pista: typeof window.Pista, grupo: null, filhos: null, fora: null, altos: [], chaves: []};
  try { r.chaves = Object.keys(window.Pista).slice(0, 40); } catch(e) {}
  if (window.Pista && window.Pista.grupo) {
    r.grupo = true; r.filhos = window.Pista.grupo.children.length;
    const bb = new T.Box3();
    window.Pista.grupo.children.forEach((o, i) => {
      bb.setFromObject(o);
      if (!bb.isEmpty() && bb.max.y > 3.5) r.altos.push([i, o.name || o.type, +bb.max.y.toFixed(1), o.visible]);
    });
  } else r.grupo = 'sem grupo';
  r.fora = window.Pista ? window.Pista.__arenaFora : null;
  return r;
}
"""
with sync_playwright() as pw:
    br = pw.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
    pg = br.new_page(viewport={"width":720,"height":405})
    logs = []
    pg.on("console", lambda m: logs.append(m.text[:150]))
    pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
    pg.wait_for_timeout(2000)
    try: pg.evaluate("window.Jogo && window.Jogo.carrega && window.Jogo.carrega()")
    except Exception as e: out["erro_carrega"] = str(e)[:150]
    t0=time.time()
    while time.time()-t0 < 100:
        if pg.evaluate("!!(window.__jogo && window.__cena)"): break
        pg.wait_for_timeout(500)
    pg.wait_for_timeout(12000)
    out["estado"] = pg.evaluate(JS)
    out["logs"] = [l for l in logs if 'LIVRE' in l or 'BOOT' in l][-12:]
    br.close()
json.dump(out, open('/root/arrancada/pecas/estado_livre.json','w'), ensure_ascii=False, indent=1)
print(json.dumps(out, ensure_ascii=False)[:1500])
