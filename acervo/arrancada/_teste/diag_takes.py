import asyncio, json
from playwright.async_api import async_playwright

LAB = "http://127.0.0.1:8901/_teste/lab-camera.html?carro={}&rival={}&comp={}"
CARROS = [("ferrari", "/models/ferrari.glb", 4.53), ("corvette", "/models/corvette.glb", 4.46)]

JS = """(a) => {
  var out = { lado: null, poses: [] };
  W = a.w; H = a.h;
  renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix();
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
  function topoFundo(p) {
    var min = 1e9;
    fundo.forEach(function (b) {
      for (var i = 0; i < 8; i++) {
        var q = new T.Vector3((i & 1) ? b.max.x : b.min.x, (i & 2) ? b.max.y : b.min.y,
                              (i & 4) ? b.max.z : b.min.z).project(camera);
        min = Math.min(min, (1 - q.y) / 2 * H);
      }
    });
    return Math.round(min);
  }
  function med(p) {
    var m = aplica(p, true);
    var hor = new T.Vector3(p.pos[0] + 4000, p.pos[1], p.pos[2]).project(camera);
    return { carro: m.carroJogadorPct, y0: m.caixaJog[1], y3: m.caixaJog[3],
             x0: m.caixaJog[0], x2: m.caixaJog[2], dentro: m.jogDentroDoQuadro,
             rival: m.rivalVisivelPct, topoFundo: topoFundo(p),
             hor: Math.round((1 - hor.y) / 2 * H),
             cy: +((m.caixaJog[1] + m.caixaJog[3]) / 2 / H * 100).toFixed(1) };
  }
  // camera de jogo (pose travada) pelo codigo real
  Cameras.usa('lado', true);
  var q = Cameras.passo(0, 0);
  out.lado = med({ pos: q.pos, alvo: q.alvo, fov: q.fov });
  out.lado.pose = q.pos.map(v => +v.toFixed(3)).concat(q.alvo.map(v => +v.toFixed(3)), [+q.fov.toFixed(2)]);
  out.poses = a.poses.map(function (p) { p.nome && (void 0); var r = med(p); r.n = p.nome; return r; });
  return out;
}"""

POSES = [
    # painel: frente baixa
    {"nome": "p10_0.7_5.5_1.1", "pos": [10, 0.7, 5.5], "alvo": [0.5, 1.1, -0.2], "fov": 28},
    {"nome": "p10_0.7_5.5_0.8", "pos": [10, 0.7, 5.5], "alvo": [0.5, 0.8, -0.2], "fov": 28},
    {"nome": "p12_1.0_7_1.1", "pos": [12, 1.0, 7], "alvo": [0.5, 1.1, -0.2], "fov": 28},
    # rasante: tracking baixo
    {"nome": "r10_0.7_6.5_1.1", "pos": [10, 0.7, 6.5], "alvo": [1.0, 1.1, -0.2], "fov": 34},
    {"nome": "r12_1.0_8_1.1", "pos": [12, 1.0, 8], "alvo": [1.0, 1.1, -0.2], "fov": 34},
    # chegada
    {"nome": "c10_0.7_7_1.2", "pos": [10, 0.7, 7], "alvo": [0.5, 1.2, -1.0], "fov": 28},
    {"nome": "c12_1.0_8_1.2", "pos": [12, 1.0, 8], "alvo": [0.5, 1.2, -1.0], "fov": 28},
]


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        for nome, url, comp in CARROS:
            pg = await b.new_page(viewport={"width": 1280, "height": 720})
            await pg.goto(LAB.format(url, url, comp), wait_until="domcontentloaded", timeout=90000)
            await pg.wait_for_function("window.__pronto===true", timeout=300000)
            for w, h, base in [(1280, 720, 504), (1024, 768, 544), (864, 1080, 856)]:
                r = await pg.evaluate(JS, {"w": w, "h": h, "poses": POSES})
                L = r['lado']
                print(f"\n[{nome}] {w}x{h}  LADO carro={L['carro']:.1f}% y={L['y0']}-{L['y3']} (hud {base}) "
                      f"inv={max(0, L['y3']-base)} dentro={L['dentro']} rival={L['rival']:.0f}% "
                      f"cy={L['cy']}% hor={L['hor']} topoFundo={L['topoFundo']} pose={L['pose']}")
                for m in r['poses']:
                    print(f"   {m['n']:18s} carro={m['carro']:5.1f}% y={m['y0']}-{m['y3']} inv={max(0, m['y3']-base):4.0f} "
                          f"x={m['x0']}-{m['x2']} dentro={int(m['dentro'])} cy={m['cy']}% hor={m['hor']} fundo={m['topoFundo']}")
            await pg.close()
        await b.close()

asyncio.run(main())
