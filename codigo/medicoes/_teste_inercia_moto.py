import json, time
from playwright.sync_api import sync_playwright

MED = """() => {
  var M = window.MOTO, T = window.THREE;
  if (!M || !M.cena) return {erro:'sem MOTO'};
  var sc = M.cena();
  var st = M.estado || {};
  var corpo = null, rodas = [];
  sc.traverse(function(o){
    if (o.name === 'corpo' || o.userData.role === 'corpo') corpo = o;
    if (/roda/i.test(o.name||'')) rodas.push(o);
  });
  var out = {lean: st.lean, pitch: st.pitch, queda: st.queda, kmh: st.kmh,
             corpoY: null, corpoRx: null, rodas: []};
  if (corpo) {
    out.corpoY = +corpo.position.y.toFixed(4);
    out.corpoRx = +corpo.rotation.x.toFixed(4);
    out.corpoRz = +corpo.rotation.z.toFixed(4);
    out.corpoZ = +corpo.position.z.toFixed(3);
  }
  if (T) {
    rodas.slice(0,4).forEach(function(r){
      var b = new T.Box3().setFromObject(r);
      out.rodas.push({n: r.name, minY: +b.min.y.toFixed(4), maxY: +b.max.y.toFixed(4),
                      cx: +((b.min.x+b.max.x)/2).toFixed(3)});
    });
  }
  var m4 = window.MOTO4 && window.MOTO4.estado ? window.MOTO4.estado() : {};
  out.marcha = m4.marcha; out.rpm = m4.rpm; out.emb = m4.emb;
  return out;
}"""

with sync_playwright() as p:
    b = p.webkit.launch(headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto("https://bancada.listerfy.com.br/jogo.html", wait_until="load", timeout=60000)
    time.sleep(1.5)
    pg.evaluate("() => HUB.abre('jogar')")
    time.sleep(0.5)
    pg.evaluate("""() => { var b=[...document.querySelectorAll('.hb-tela[data-tela=\"jogar\"] .hb-bt')]
        .filter(function(e){ return e.textContent.trim().indexOf('Moto')===0; })[0]; b.click(); }""")
    for i in range(10):
        time.sleep(1.5)
        if pg.evaluate("() => !!window.__MOTO_ATIVO"): break
    time.sleep(1.0)
    # fecha o tutorial (COMEÇAR) para o loop do motor rodar
    pg.evaluate("""() => { var d=[...document.querySelectorAll('div')].filter(function(x){
        return x.textContent.trim()==='COMEÇAR' && x.offsetParent!==null;});
        if(d.length){ d[0].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); d[0].click(); } }""")
    time.sleep(1.0)
    print("PARADO:", json.dumps(pg.evaluate(MED), ensure_ascii=False))

    # acelera (tecla W) e depois inclina forte
    pg.evaluate("() => window.MOTO4.gas(true)")
    time.sleep(3.0)
    print("ACELERANDO:", json.dumps(pg.evaluate(MED), ensure_ascii=False))
    pg.evaluate("() => window.MOTO4.dirigir && window.MOTO4.dirigir(1)")
    time.sleep(1.4)
    print("INCLINANDO:", json.dumps(pg.evaluate(MED), ensure_ascii=False))
    time.sleep(2.0)
    print("NO LIMITE:", json.dumps(pg.evaluate(MED), ensure_ascii=False))
    pg.screenshot(path="/root/arrancada/_prova_lean.png")
    b.close()
