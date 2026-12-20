import asyncio, json, itertools
from playwright.async_api import async_playwright

LAB = "http://127.0.0.1:8901/_teste/lab-camera.html?carro={}&rival={}&comp={}"
CARROS = [("ferrari", "/models/ferrari.glb", 4.53), ("corvette", "/models/corvette.glb", 4.51)]
ASPECTOS = [(1280, 720), (1024, 768), (864, 1080)]
HUD = {(1280, 720): 504, (1024, 768): 544, (864, 1080): 856}   # hud-base top, medido no build no ar

JS = """(a) => {
  var out = [];
  W = a.w; H = a.h;
  renderer.setSize(W, H);
  camera.aspect = W / H; camera.updateProjectionMatrix();
  // fundo de horizonte: caixas com z < -30 e topo alto (arvoredo, torre, galpoes)
  var fundo = [];
  scene.traverse(function (n) {
    if (!n.isMesh) return;
    var b = new T.Box3().setFromObject(n);
    if (b.max.z < -30 && b.max.y > 12) fundo.push(b);
  });
  window.JOGO.carro.x = 0; window.JOGO.rival.x = 0;
  carroJog.grupo.position.set(0, 0, P.ZJOG);
  carroAdv.grupo.position.set(0, 0, P.ZADV);
  carroJog.grupo.updateMatrixWorld(true); carroAdv.grupo.updateMatrixWorld(true);
  a.poses.forEach(function (p) {
    var m = aplica(p, true);
    var topo = 1e9;
    fundo.forEach(function (b) {
      for (var i = 0; i < 8; i++) {
        var q = new T.Vector3((i & 1) ? b.max.x : b.min.x, (i & 2) ? b.max.y : b.min.y,
                              (i & 4) ? b.max.z : b.min.z).project(camera);
        topo = Math.min(topo, (1 - q.y) / 2 * H);
      }
    });
    var hor = new T.Vector3(p.pos[0] + 4000, p.pos[1], p.pos[2]).project(camera);
    out.push({
      n: p.nome,
      carro: m.carroJogadorPct,
      y0: m.caixaJog[1], y3: m.caixaJog[3], x0: m.caixaJog[0], x2: m.caixaJog[2],
      cy: +((m.caixaJog[1] + m.caixaJog[3]) / 2 / H * 100).toFixed(1),
      dentro: m.jogDentroDoQuadro, rival: m.rivalVisivelPct,
      topoFundo: Math.round(topo), hor: Math.round((1 - hor.y) / 2 * H)
    });
  });
  return out;
}"""


def poses_painel():
    for d, h, zz, ya in itertools.product([8, 10, 12], [0.5, 0.7, 1.0], [4, 5.5, 7], [0.8, 1.1, 1.4]):
        yield {"nome": f"p{d}_{h}_{zz}_{ya}", "pos": [d, h, zz], "alvo": [0.5, ya, -0.2], "fov": 28}


def poses_rasante():
    for d, h, zz, ya in itertools.product([8, 10, 12, 14], [0.5, 0.7, 1.0], [4, 5.5, 7, 8.5], [0.8, 1.1]):
        yield {"nome": f"r{d}_{h}_{zz}_{ya}", "pos": [d, h, zz], "alvo": [1.0, ya, -0.2], "fov": 34}


def poses_chegada():
    for d, h, zz, ya in itertools.product([8, 10, 12], [0.5, 0.7, 1.0], [4, 5.5, 7], [0.9, 1.2]):
        yield {"nome": f"c{d}_{h}_{zz}_{ya}", "pos": [d, h, zz], "alvo": [0.5, ya, -1.0], "fov": 28}


async def main():
    fam = {"painel": list(poses_painel()), "rasante": list(poses_rasante()), "chegada": list(poses_chegada())}
    res = {k: {c[0]: {} for c in CARROS} for k in fam}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        for nome, url, comp in CARROS:
            pg = await b.new_page(viewport={"width": 1280, "height": 720})
            await pg.goto(LAB.format(url, url, comp), wait_until="domcontentloaded", timeout=90000)
            await pg.wait_for_function("window.__pronto===true", timeout=300000)
            box = await pg.evaluate("""() => { var b = new THREE.Box3().setFromObject(carroJog.grupo);
                var s = b.getSize(new THREE.Vector3());
                return [+s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2), +carroJog.comp.toFixed(2)]; }""")
            print(f"=== {nome}: caixa X={box[0]} Y={box[1]} Z={box[2]} comp={box[3]}")
            for w, h in ASPECTOS:
                for take, lista in fam.items():
                    got = await pg.evaluate(JS, {"w": w, "h": h, "poses": lista})
                    res[take][nome][f"{w}x{h}"] = got
            await pg.close()
        await b.close()

    # ---------------- escolha: mesma pose para os DOIS carros nos TRES formatos
    for take, lista in fam.items():
        hud = {f"{w}x{h}": HUD[(w, h)] for w, h in ASPECTOS}
        bons = []
        for i, po in enumerate(lista):
            ok = True; info = {}
            for nome, _, _ in CARROS:
                for w, h in ASPECTOS:
                    m = res[take][nome][f"{w}x{h}"][i]
                    base = HUD[(w, h)]
                    passa = (m['dentro'] and m['y3'] <= base - 18 and
                             26 <= m['carro'] <= 46 and m['topoFundo'] <= 0)
                    if not passa:
                        ok = False; break
                    info[(nome, w, h)] = m
                if not ok:
                    break
            if ok:
                carro = max(info[k]['carro'] for k in info)
                cy = max(info[k]['cy'] for k in info)
                margem = min(HUD[(w, h)] - info[(nome, w, h)]['y3'] for nome, _, _ in CARROS for w, h in ASPECTOS)
                bons.append((abs(carro - 34) - margem * 0.1, po, carro, cy, margem, info))
        bons.sort(key=lambda t: t[0])
        print(f"\n########## {take}: {len(bons)} poses passam nos 2 carros x 3 formatos")
        for _, po, carro, cy, margem, info in bons[:5]:
            print(f"  {po['nome']:18s} pos={po['pos']} alvo={po['alvo']} fov={po['fov']}")
            print(f"     carro max {carro:.1f}% · centro max {cy:.0f}% · margem HUD min {margem:.0f}px · topoFundo {max(info[k]['topoFundo'] for k in info)}px")
            for nome, _, _ in CARROS:
                linha = " · ".join(f"{w}x{h}: {info[(nome,w,h)]['carro']:.1f}% y{info[(nome,w,h)]['y3']} h{info[(nome,w,h)]['hor']}"
                                   for w, h in ASPECTOS)
                print(f"       {nome:9s} {linha}")
            print(json.dumps({k[0] + f"{k[1]}x{k[2]}": {kk: vv for kk, vv in v.items() if kk != 'n'} for k, v in list(info.items())[:1]}))
        json.dump({take: [{"p": po, "carro": carro, "cy": cy, "margem": margem} for _, po, carro, cy, margem, info in bons[:12]]}, indent=1,
                  fp=open(f"/tmp/takes_{take}_22b2.json", "w"))

asyncio.run(main())
