import json
from playwright.sync_api import sync_playwright
URL = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle","--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.goto(URL, wait_until="domcontentloaded"); pg.wait_for_timeout(4000)
    pg.evaluate("() => { const x=[...document.querySelectorAll('button')].find(t=>/COME/i.test(t.textContent)); x&&x.click(); }")
    pg.wait_for_timeout(2500)
    for _ in range(4):
        if pg.evaluate("() => !!document.querySelector('input#pvalt')"): break
        pg.evaluate("() => { const x=[...document.querySelectorAll('button')].find(t=>t.textContent.trim()==='CAM'); x&&x.click(); }")
        pg.wait_for_timeout(500)
    print(json.dumps(pg.evaluate("""() => {
      const out = {three: !!window.THREE, keys: Object.keys(window.MOTO4).slice(0,40)};
      out.estado = Object.keys(window.MOTO4.estado ? (window.MOTO4.estado()||{}) : {});
      out.camKeys = window.MOTO4.camera ? Object.keys(window.MOTO4.camera).slice(0,20) : null;
      out.camType = window.MOTO4.camera ? window.MOTO4.camera.type : null;
      out.cw = typeof window.MOTO4.cameraWorld === 'function' ? window.MOTO4.cameraWorld() : null;
      out.corpo = window.MOTO.corpoWorld(new THREE.Vector3());
      out.pov = document.querySelector('input#pvalt') ? document.querySelector('input#pvalt').value : null;
      return out;
    }"""), ensure_ascii=False, indent=1))
    b.close()
