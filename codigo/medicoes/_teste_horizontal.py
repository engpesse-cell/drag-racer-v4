import json, time
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"

PROBE = r"""
() => {
  const out = { ok: false };
  try {
    const cam = window.MOTO4.camera;
    const bw = new THREE.Vector3();
    window.MOTO.corpoWorld(bw);
    const topo = bw.clone(); topo.y += 1.0;            // topo do tanque
    const ndc = topo.clone().project(cam);
    const e = window.MOTO4.estado() || {};
    const ci = window.MOTO4.camInfo ? window.MOTO4.camInfo() : {};
    out.ok = true;
    out.kmh   = Math.round(e.kmh || 0);
    out.lean  = +(e.lean || 0).toFixed(1);
    out.lane  = +(e.lane || 0).toFixed(2);
    out.vlat  = +(e.vlat || 0).toFixed(2);
    out.ndcx  = +ndc.x.toFixed(3);
    out.ndcy  = +ndc.y.toFixed(3);
    out.roll  = ci.roll;
    out.leanCam = ci.leanCam;
    out.cam = { x: +cam.position.x.toFixed(2), y: +cam.position.y.toFixed(2), z: +cam.position.z.toFixed(2) };
    out.body = { x: +bw.x.toFixed(2), y: +bw.y.toFixed(2), z: +bw.z.toFixed(2) };
  } catch (err) { out.err = String(err).slice(0, 120); }
  return out;
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.goto(URL, wait_until="domcontentloaded")
    pg.wait_for_timeout(4000)
    try:
        pg.get_by_text("COMEÇAR", exact=False).first.click(timeout=8000)
    except Exception:
        pg.evaluate("() => { const b=[...document.querySelectorAll('button')].find(x=>/COME/i.test(x.textContent)); b&&b.click(); }")
    pg.wait_for_timeout(2500)

    # garante POV (camModo 0): clica CAM ate o painel de POV aparecer
    for _ in range(4):
        if pg.evaluate("() => !!document.querySelector('input#pvalt')"):
            break
        pg.evaluate("() => { const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='CAM'); b&&b.click(); }")
        pg.wait_for_timeout(500)

    linhas = []
    def snap(tag, shot=None):
        d = pg.evaluate(PROBE)
        d["tag"] = tag
        linhas.append(d)
        if shot:
            pg.screenshot(path=shot)
        return d

    snap("parado", "/root/arrancada/_h_0_parado.png")
    pg.keyboard.down("w")
    for i in range(4):
        pg.wait_for_timeout(700)
        snap(f"acel{i}")
    pg.keyboard.down("d")
    for i in range(6):
        pg.wait_for_timeout(450)
        snap(f"dir{i}", "/root/arrancada/_h_1_dir.png" if i == 4 else None)
    pg.keyboard.up("d")
    for i in range(6):
        pg.wait_for_timeout(450)
        snap(f"volta{i}", "/root/arrancada/_h_2_volta.png" if i == 3 else None)
    pg.keyboard.up("w")
    pg.wait_for_timeout(800)
    snap("fim", "/root/arrancada/_h_3_fim.png")

    print(json.dumps(linhas, ensure_ascii=False, indent=1))
    b.close()
