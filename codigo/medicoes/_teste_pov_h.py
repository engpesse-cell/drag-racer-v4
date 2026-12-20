import json
from playwright.sync_api import sync_playwright
URL = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
PROBE = r"""
() => {
  const o = {};
  try {
    const cw = window.MOTO4.cameraWorld();
    const bw = window.MOTO.corpoWorld(new THREE.Vector3());
    const e  = window.MOTO4.estado() || {};
    const ci = window.MOTO4.camInfo ? window.MOTO4.camInfo() : {};
    o.kmh = Math.round(e.kmh||0); o.lean = +(e.lean||0).toFixed(1);
    o.cam = cw.cam;
    o.camz = +cw.pos[2].toFixed(2); o.camy = +cw.pos[1].toFixed(2);
    o.bodyz = +bw.z.toFixed(2); o.bodyx = +bw.x.toFixed(2);
    o.dz = +(cw.pos[2]-bw.z).toFixed(2); o.dx = +(cw.pos[0]-bw.x).toFixed(2);
    o.roll = ci.roll; o.leanCam = ci.leanCam;
  } catch(err){ o.err = String(err).slice(0,120); }
  return o;
}
"""
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle","--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.goto(URL, wait_until="domcontentloaded"); pg.wait_for_timeout(4000)
    pg.evaluate("() => { const x=[...document.querySelectorAll('button')].find(t=>/COME/i.test(t.textContent)); x&&x.click(); }")
    pg.wait_for_timeout(2500)
    for _ in range(4):
        if pg.evaluate("() => window.MOTO4.cameraWorld().cam === 0"): break
        pg.keyboard.press("c"); pg.wait_for_timeout(600)
    print("camModo:", pg.evaluate("() => window.MOTO4.cameraWorld().cam"))
    rows=[]
    def snap(tag, shot=None):
        d = pg.evaluate(PROBE); d["tag"]=tag; rows.append(d)
        if shot: pg.screenshot(path=shot)
    snap("parado","/root/arrancada/_p_0_parado.png")
    pg.keyboard.down("w")
    for i in range(4): pg.wait_for_timeout(700); snap(f"acel{i}")
    pg.keyboard.down("d")
    for i in range(6): pg.wait_for_timeout(450); snap(f"dir{i}", "/root/arrancada/_p_1_dir.png" if i in (2,5) else None)
    pg.keyboard.up("d")
    for i in range(6): pg.wait_for_timeout(450); snap(f"volta{i}", "/root/arrancada/_p_2_volta.png" if i==3 else None)
    pg.keyboard.up("w"); pg.wait_for_timeout(700); snap("fim","/root/arrancada/_p_3_fim.png")
    for r in rows:
        print(f'{r.get("tag"):>8} cam={r.get("cam")} kmh={r.get("kmh"):>3} lean={r.get("lean"):>6} camz={r.get("camz"):>7} bodyz={r.get("bodyz"):>7} dz={r.get("dz"):>6} dx={r.get("dx"):>6} roll={r.get("roll")} leanCam={r.get("leanCam")}')
    b.close()
