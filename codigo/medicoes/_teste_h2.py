import json
from playwright.sync_api import sync_playwright
URL = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"

PROBE = r"""
() => {
  const out = {};
  try {
    const cw = window.MOTO4.cameraWorld();
    const bw = window.MOTO.corpoWorld(new THREE.Vector3());
    const e  = window.MOTO4.estado() || {};
    const ci = window.MOTO4.camInfo ? window.MOTO4.camInfo() : {};
    out.kmh  = Math.round(e.kmh ?? e.v ?? 0);
    out.lean = +(e.lean || 0).toFixed(1);
    out.lane = +(e.laneZ ?? e.lane ?? 0).toFixed(2);
    out.cam  = [+cw.pos[0].toFixed(2), +cw.pos[1].toFixed(2), +cw.pos[2].toFixed(2)];
    out.body = [+bw.x.toFixed(2), +bw.y.toFixed(2), +bw.z.toFixed(2)];
    out.dz   = +(cw.pos[2] - bw.z).toFixed(2);   // camera deve andar JUNTO com a moto
    out.dx   = +(cw.pos[0] - bw.x).toFixed(2);
    out.camModo = cw.cam;
    out.roll = ci.roll; out.leanCam = ci.leanCam;
    out.estadoKeys = Object.keys(e);
  } catch (err) { out.err = String(err).slice(0,120); }
  return out;
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle","--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.goto(URL, wait_until="domcontentloaded"); pg.wait_for_timeout(4000)
    pg.evaluate("() => { const x=[...document.querySelectorAll('button')].find(t=>/COME/i.test(t.textContent)); x&&x.click(); }")
    pg.wait_for_timeout(2500)
    for _ in range(5):
        if pg.evaluate("() => !!document.querySelector('input#pvalt')"): break
        pg.evaluate("() => { const x=[...document.querySelectorAll('button')].find(t=>t.textContent.trim()==='CAM'); x&&x.click(); }")
        pg.wait_for_timeout(600)
    print("POV ativo:", pg.evaluate("() => !!document.querySelector('input#pvalt')"))
    rows=[]
    def snap(tag, shot=None):
        d = pg.evaluate(PROBE); d["tag"]=tag; rows.append(d)
        if shot: pg.screenshot(path=shot)
    snap("parado","/root/arrancada/_h_0_parado.png")
    pg.keyboard.down("w")
    for i in range(4):
        pg.wait_for_timeout(700); snap(f"acel{i}")
    pg.keyboard.down("d")
    for i in range(6):
        pg.wait_for_timeout(450); snap(f"dir{i}", "/root/arrancada/_h_1_dir.png" if i==4 else None)
    pg.keyboard.up("d")
    for i in range(6):
        pg.wait_for_timeout(450); snap(f"volta{i}", "/root/arrancada/_h_2_volta.png" if i==3 else None)
    pg.keyboard.up("w"); pg.wait_for_timeout(700); snap("fim","/root/arrancada/_h_3_fim.png")
    for r in rows:
        print(f'{r.get("tag"):>8} kmh={r.get("kmh"):>3} lean={r.get("lean"):>6} lane={r.get("lane"):>6} cam={r.get("cam")} body={r.get("body")} dz={r.get("dz"):>6} dx={r.get("dx"):>6} modo={r.get("camModo")} roll={r.get("roll")}')
    print("estadoKeys:", rows[-1].get("estadoKeys"))
    b.close()
