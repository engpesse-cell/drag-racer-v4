import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"

PROBE = r"""
() => {
  const o = {};
  try {
    const e = window.MOTO4.estado() || {};
    const l = window.MOTO4.lane() || {};
    const cw = window.MOTO4.cameraWorld();
    const bw = window.MOTO.corpoWorld(new THREE.Vector3());
    const b = window.BRIGA ? window.BRIGA.estado() : null;
    o.kmh = Math.round(l.kmh || 0);
    o.empina = +(l.empina || 0).toFixed(3);
    o.lean = +(l.lean || 0).toFixed(1);
    o.lane = +(l.lane || 0).toFixed(2);
    o.roll = window.MOTO4.camInfo ? window.MOTO4.camInfo().roll : null;
    o.camz = +cw.pos[2].toFixed(2); o.bodyz = +bw.z.toFixed(2);
    o.dz = +(cw.pos[2] - bw.z).toFixed(2);
    o.arma = b ? b.arma : null; o.nitro = b ? b.nitro : null; o.pontos = b ? b.pontos : null;
    o.rivais = b ? b.rivais : null;
    o.itens = b ? b.itens.length : null;
    const p = document.querySelector('#pvpeso');
    o.peso = p ? p.value : null;
    o.sliders = [...document.querySelectorAll('#pvalt,#pvav,#pvfov,#pvdin,#pvpeso')].map(x => x.id + '=' + x.value);
  } catch (err) { o.err = String(err).slice(0, 160); }
  return o;
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.goto(URL, wait_until="domcontentloaded")
    pg.wait_for_timeout(5000)
    pg.evaluate("() => { const x=[...document.querySelectorAll('button')].find(t=>/COME/i.test(t.textContent)); x&&x.click(); }")
    pg.wait_for_timeout(2000)

    rows = []
    def snap(tag, shot=None):
        d = pg.evaluate(PROBE); d["tag"] = tag; rows.append(d)
        if shot: pg.screenshot(path=shot)
        return d

    snap("parado", "/root/arrancada/_r_0_parado.png")

    # --- EMPINADA: largada de verdade (embreagem segurada, giro alto, solta)
    pg.keyboard.down("Shift")          # abre a embreagem
    pg.keyboard.down("w")
    pg.wait_for_timeout(1200)          # giro sobe
    pg.keyboard.up("Shift")            # solta devagar (o jogo fecha em ~0.4 s)
    for i in range(10):
        pg.wait_for_timeout(300)
        d = snap("largada%d" % i)
        if i == 3: pg.screenshot(path="/root/arrancada/_r_1_empinada.png")
    pg.keyboard.up("w")
    pg.wait_for_timeout(800)

    # --- SOCOS: aproximar de um adversario e bater com D
    antes = pg.evaluate(PROBE)
    golpes = []
    for i in range(8):
        pg.keyboard.press("d")
        pg.wait_for_timeout(260)
        g = pg.evaluate("() => window.BRIGA.estado()")
        golpes.append(g["rivais"])
    pg.screenshot(path="/root/arrancada/_r_2_soco.png")

    # --- SETA inclina (A/D nao inclinam mais)
    pg.keyboard.down("w")
    pg.wait_for_timeout(600)
    pg.keyboard.down("ArrowRight")
    pg.wait_for_timeout(1200)
    dir_ = snap("seta_direita", "/root/arrancada/_r_3_seta_dir.png")
    pg.keyboard.up("ArrowRight")
    pg.wait_for_timeout(900)
    volta = snap("seta_solta")

    # --- PESO 100%: camera tem que ficar para tras
    pg.evaluate("""() => { const e=document.querySelector('#pvpeso');
        e.value=100; e.dispatchEvent(new Event('input',{bubbles:true})); }""")
    pg.wait_for_timeout(300)
    pg.keyboard.down("ArrowRight"); pg.wait_for_timeout(1400)
    peso100 = snap("peso100_dir", "/root/arrancada/_r_4_peso100.png")
    pg.keyboard.up("ArrowRight"); pg.wait_for_timeout(1000)
    peso100v = snap("peso100_volta")
    pg.evaluate("""() => { const e=document.querySelector('#pvpeso');
        e.value=0; e.dispatchEvent(new Event('input',{bubbles:true})); }""")
    pg.keyboard.up("w")
    pg.wait_for_timeout(600)
    peso0 = snap("peso0")

    # --- vista de fora (CAM 3) para ver canteiro, rivais e itens
    for _ in range(4):
        pg.keyboard.press("c"); pg.wait_for_timeout(500)
        if pg.evaluate("() => window.MOTO4.cameraWorld().cam === 2"): break
    pg.wait_for_timeout(800)
    pg.screenshot(path="/root/arrancada/_r_5_canteiro.png")

    print("== LARGADA / EMPINADA ==")
    for r in rows:
        if r["tag"].startswith("largada"):
            print(r["tag"], "kmh", r["kmh"], "empina", r["empina"], "lane", r["lane"])
    print("max empina:", max(x["empina"] for x in rows))
    print("== SOCOS ==")
    print("antes:", json.dumps(antes["rivais"]))
    print("depois:", json.dumps(golpes[-1]))
    print("pontos:", pg.evaluate("() => window.BRIGA.estado().pontos"))
    print("== SETA ==", dir_["lean"], dir_["kmh"], "| volta:", volta["lean"], "dz", dir_["dz"], volta["dz"])
    print("== PESO 0 vs 100 ==")
    print("peso0:", peso0["peso"], "dz", peso0["dz"], "camz", peso0["camz"], "bodyz", peso0["bodyz"])
    print("peso100:", peso100["peso"], "dz", peso100["dz"], "camz", peso100["camz"], "bodyz", peso100["bodyz"])
    print("== SLIDERS ==", peso100["sliders"])
    print("== ERRO ==", [r.get("err") for r in rows if r.get("err")])
    b.close()
