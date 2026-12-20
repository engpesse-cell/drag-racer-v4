import json, time
from playwright.sync_api import sync_playwright

MED = """() => {
  var M = window.MOTO, T = window.THREE;
  if (!M || !M.estado) return {erro:'sem MOTO'};
  var S = M.estado, out = {lean: S.lean, pitch: S.pitch, queda: S.queda, kmh: S.kmh,
      lane: S.lane, dist: S.dist};
  var c = S.corpo;
  if (c) { out.corpoY = +c.position.y.toFixed(4); out.corpoZ = +c.position.z.toFixed(3);
           out.rx = +c.rotation.x.toFixed(4); out.rz = +c.rotation.z.toFixed(4); }
  out.rodas = [];
  if (T) {
    ['rodaTras','rodaFrente','quadro'].forEach(function(k){
      var o = S.parts && S.parts[k];
      if (!o) return;
      var b = new T.Box3().setFromObject(o);
      out.rodas.push({n:k, minY:+b.min.y.toFixed(4), z:+((b.min.z+b.max.z)/2).toFixed(3)});
    });
  }
  var m4 = window.MOTO4 && window.MOTO4.estado ? window.MOTO4.estado() : {};
  out.marcha = m4.marcha; out.rpm = m4.rpm; out.emb = m4.emb; out.kmhM4 = m4.kmh;
  return out;
}"""

with sync_playwright() as p:
    b = p.webkit.launch(headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto("https://bancada.listerfy.com.br/jogo.html?carro=busa&pista=rota66&modo=livre&auto=1",
            wait_until="load", timeout=60000)
    for i in range(12):
        time.sleep(1.5)
        if pg.evaluate("() => !!window.__MOTO_ATIVO"): break
    time.sleep(1.0)
    pg.evaluate("""() => { var d=[...document.querySelectorAll('div')].filter(function(x){
        return x.textContent.trim()==='COMEÇAR' && x.offsetParent!==null;});
        if(d.length){ d[0].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); d[0].click(); } }""")
    time.sleep(1.2)
    print("PARADO   :", json.dumps(pg.evaluate(MED), ensure_ascii=False))
    pg.evaluate("() => window.MOTO4.gas(true)")
    time.sleep(3.5)
    print("ACELERANDO:", json.dumps(pg.evaluate(MED), ensure_ascii=False))
    pg.evaluate("() => window.MOTO4.dirigir && window.MOTO4.dirigir(1)")
    time.sleep(1.2)
    print("CURVA +1 :", json.dumps(pg.evaluate(MED), ensure_ascii=False))
    time.sleep(2.5)
    print("NO LIMITE:", json.dumps(pg.evaluate(MED), ensure_ascii=False))
    pg.screenshot(path="/root/arrancada/_prova_lean.png")
    b.close()
