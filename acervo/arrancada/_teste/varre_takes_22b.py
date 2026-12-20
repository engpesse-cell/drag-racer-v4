import asyncio, json, itertools
from playwright.async_api import async_playwright

Q = "carro=/models/impreza/scene.gltf&rival=/models/impreza/scene.gltf&comp=4.4"
LAB = f"http://127.0.0.1:8901/_teste/lab-camera.html?{Q}"
LIVE = "https://bancada.listerfy.com.br/_arrancada/"
VISTAS = [(1280, 720), (1024, 768), (864, 1080)]

JS_HUD = """() => {
  var t = document.querySelector('.hud-topo'), b = document.querySelector('.hud-base');
  return { topo: t ? Math.round(t.getBoundingClientRect().bottom) : null,
           base: b ? Math.round(b.getBoundingClientRect().top) : null };
}"""

# varredura: poses absolutas (carro em x=0, rival em x=0, vaio 9 m real)
JS_VARRE = """(lista) => {
  ZJ = P.ZJOG; ZA = P.ZADV; LARGFAIXA = P.LARG;
  window.JOGO.carro.x = 0; window.JOGO.rival.x = 0;
  carroJog.grupo.position.set(0, 0, P.ZJOG);
  carroAdv.grupo.position.set(0, 0, P.ZADV);
  carroJog.grupo.updateMatrixWorld(true); carroAdv.grupo.updateMatrixWorld(true);
  return lista.map(function (p) { return aplica(p, true); });
}"""


def filtra(ms, poses, hud_base, alvo=38.0):
    bons = []
    for p, m in zip(poses, ms):
        if not m['jogDentroDoQuadro']:
            continue
        if m['caixaJog'][3] > hud_base:
            continue
        if m['carroJogadorPct'] < 26 or m['carroJogadorPct'] > 50:
            continue
        bons.append((abs(m['carroJogadorPct'] - alvo), p, m))
    bons.sort(key=lambda t: t[0])
    return bons


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox", "--mute-audio"])

        hud = {}
        for w, h in VISTAS:
            got = None
            for tent in range(3):
                pg = await b.new_page(viewport={"width": w, "height": h})
                try:
                    await pg.goto(LIVE + "?nc=" + str(w), wait_until="commit", timeout=45000)
                    await pg.wait_for_function("document.querySelector('.hud-base') !== null", timeout=60000)
                    got = await pg.evaluate(JS_HUD)
                    got['fonte'] = 'no ar'
                except Exception as e:
                    print(f"   (tentativa {tent+1} em {w}x{h} falhou: {str(e)[:80]})")
                await pg.close()
                if got:
                    break
            if not got:                       # fallback: mesmos arquivos, servidor local
                pg = await b.new_page(viewport={"width": w, "height": h})
                await pg.goto(f"http://127.0.0.1:8901/index.html", wait_until="commit", timeout=45000)
                await pg.wait_for_function("document.querySelector('.hud-base') !== null", timeout=60000)
                got = await pg.evaluate(JS_HUD)
                got['fonte'] = 'local (md5 conferido)'
                await pg.close()
            hud[f"{w}x{h}"] = got
        print("HUD no ar:", json.dumps(hud))

        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(LAB, wait_until="domcontentloaded", timeout=90000)
        await pg.wait_for_function("window.__pronto===true", timeout=240000)
        base720 = hud["1280x720"]["base"]

        def mede(nome, poses):
            got = asyncio.get_event_loop()
            return poses

        async def varre(nome, poses, alvo=38.0):
            ms = await pg.evaluate(JS_VARRE, poses)
            bons = filtra(ms, poses, base720, alvo)
            print(f"\n--- {nome}: {len(poses)} poses, {len(bons)} passam (carro inteiro, HUD 0 px, 26-50%)")
            for d, po, m in bons[:6]:
                print(f"   carro={m['carroJogadorPct']:5.1f}% jogY={m['caixaJog'][1]}-{m['caixaJog'][3]} "
                      f"x={m['caixaJog'][0]}-{m['caixaJog'][2]} rival={m['rivalVisivelPct']:5.1f}% "
                      f"| pos={po['pos']} alvo={po['alvo']} fov={po['fov']}")
            return bons

        # ---------------- painel: frente baixa no verde (carro parado)
        poses = []
        for d, h, zz in itertools.product([7, 8, 9, 10, 11, 12, 13], [0.7, 1.0, 1.3], [3.5, 4.5, 5.5]):
            poses.append({"nome": f"p{d}_{h}_{zz}", "pos": [d, h, zz], "alvo": [0.5, 0.8, -0.2], "fov": 28})
        painel = await varre("painel", poses)

        # ---------------- rasante: tracking baixo, carro constante (rigido)
        poses = []
        for d, h, zz, fv in itertools.product([8, 10, 12, 14, 16], [0.5, 0.8, 1.1], [5, 6.5, 8], [30, 34, 38]):
            poses.append({"nome": f"r{d}_{h}_{zz}_{fv}", "pos": [d, h, zz], "alvo": [1.0, 0.8, -0.2], "fov": fv})
        rasante = await varre("rasante", poses)

        # ---------------- chegada: baixa contra-luz, linha de meta no quadro
        poses = []
        for d, h, zz, fv in itertools.product([8, 10, 12], [0.5, 0.7, 0.9], [5, 6.5, 8], [24, 28, 32]):
            poses.append({"nome": f"c{d}_{h}_{zz}_{fv}", "pos": [d, h, zz], "alvo": [0.5, 0.9, -1.0], "fov": fv})
        chegada = await varre("chegada", poses)

        json.dump({"hud": hud,
                   "painel": [{"p": po, "m": m} for _, po, m in painel[:10]],
                   "rasante": [{"p": po, "m": m} for _, po, m in rasante[:10]],
                   "chegada": [{"p": po, "m": m} for _, po, m in chegada[:10]]},
                  open("/tmp/sweep22b.json", "w"), indent=1)
        await b.close()

asyncio.run(main())
