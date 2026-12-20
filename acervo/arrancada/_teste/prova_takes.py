import asyncio, json
from playwright.async_api import async_playwright

# prova_takes.py — re-mede os takes painel / rasante / chegada com a pose travada
# (h=9,2 · z=22 · fov 15 · pitch 21,3°). Metodo = 04-FOTO: lab-camera.html sobre o
# cameras.js REAL (o mesmo do build no ar, md5 conferido) + Playwright.
#
# Para cada take:
#   * enquadramento proprio: carro % da LARGURA, px de invasao do HUD de baixo
#     (medido no HUD do build no ar, nao em constante), dentro do quadro
#   * volta para 'lado': pose final == pose travada? HUD 0 px? carro %?
#
# O take rodado é o do jogo: Cameras.usa() + Cameras.passo(dt) no dt de 60 fps,
# com o carro andando na velocidade daquele momento (rasante = troca de 3a,
# chegada = 55 m antes da linha).

LIVE = "https://bancada.listerfy.com.br/_arrancada/"
LAB = "http://127.0.0.1:8901/_teste/lab-camera.html"
W, H = 1280, 720

JS_HUD = """() => {
  var t = document.querySelector('.hud-topo'), b = document.querySelector('.hud-base');
  return { topo: t ? t.getBoundingClientRect().bottom : null,
           base: b ? b.getBoundingClientRect().top : null,
           vw: innerWidth, vh: innerHeight,
           hudPainel: getComputedStyle(document.documentElement).getPropertyValue('--hud-painel') };
}"""

JS_TAKE = """(a) => {
  var saida = { entrada: a.entrada, blocos: [], final: null };
  var dxr = a.dxr || 0;
  window.JOGO.carro.x = a.x0; window.JOGO.rival.x = a.x0 + dxr;
  carroJog.grupo.position.set(a.x0, 0, P.ZJOG);
  carroAdv.grupo.position.set(a.x0 + dxr, 0, P.ZADV);
  Cameras.usa('lado', true); Cameras.passo(0, 0);   // câmera de jogo assentada
  Cameras.usa(a.entrada, false);                    // o corte, como o jogo faz
  var t = 0, dt = 1 / 60, n = Math.round(a.span / dt), ultimo = null, bloco = null;
  for (var i = 0; i < n; i++) {
    t += dt;
    if (a.v) { window.JOGO.carro.x += a.v * dt; carroJog.grupo.position.x = window.JOGO.carro.x; }
    var q = Cameras.passo(dt, t);
    var m = aplica({ pos: q.pos, alvo: q.alvo, fov: q.fov, roll: q.roll }, true);
    if (q.plano !== ultimo) {
      ultimo = q.plano;
      bloco = { plano: q.plano, t0: +t.toFixed(3), passos: 0, largMax: 0, largMin: 999,
                heroi: null, invMax: 0, invHeroi: 0, dentroSempre: true,
                rivalVisMin: 999, gapMin: 999 };
      saida.blocos.push(bloco);
    }
    bloco.passos++;
    var inv = Math.max(0, m.caixaJog[3] - (a.hudBase || 9999)) + Math.max(0, m.caixaAdv[3] - (a.hudBase || 9999));
    if (m.carroJogadorPct > bloco.largMax) {
      bloco.largMax = m.carroJogadorPct; bloco.heroi = m; bloco.invHeroi = inv;
      bloco.heroiT = +t.toFixed(2); bloco.heroiX = +window.JOGO.carro.x.toFixed(1);
    }
    bloco.largMin = Math.min(bloco.largMin, m.carroJogadorPct);
    bloco.invMax = Math.max(bloco.invMax, inv + Math.max(0, m.caixaJog[1] - 0) * 0); // idem abaixo
    bloco.dentroSempre = bloco.dentroSempre && m.jogDentroDoQuadro;
    bloco.rivalVisMin = Math.min(bloco.rivalVisMin, m.rivalVisivelPct);
    bloco.gapMin = Math.min(bloco.gapMin, m.gapTetoPx);
  }
  // volta para a câmera de jogo, como o jogo faz no corte
  Cameras.usa('lado', true);
  var qf = Cameras.passo(0, t);
  saida.final = { t: +t.toFixed(2), x: +window.JOGO.carro.x.toFixed(1),
                  pos: qf.pos.map(function (v) { return +v.toFixed(4); }),
                  alvo: qf.alvo.map(function (v) { return +v.toFixed(4); }),
                  fov: +qf.fov.toFixed(3), plano: qf.plano,
                  m: aplica({ pos: qf.pos, alvo: qf.alvo, fov: qf.fov, roll: qf.roll }) };
  return saida;
}"""

JS_LADO = """(x) => {
  window.JOGO.carro.x = x; window.JOGO.rival.x = x;
  carroJog.grupo.position.set(x, 0, P.ZJOG);
  carroAdv.grupo.position.set(x, 0, P.ZADV);
  Cameras.usa('lado', true);
  var q = Cameras.passo(0, 0);
  return { pos: q.pos.map(function (v) { return +v.toFixed(4); }),
           alvo: q.alvo.map(function (v) { return +v.toFixed(4); }),
           fov: +q.fov.toFixed(3),
           m: aplica({ pos: q.pos, alvo: q.alvo, fov: q.fov, roll: q.roll }) };
}"""


def inv(m, hud_base):
    return max(0, m['caixaJog'][3] - hud_base) + max(0, m['caixaAdv'][3] - hud_base)


def linha(tag, m, hud_base):
    return (f"{tag:22s} carro={m['carroJogadorPct']:5.1f}% rival={m['rivalVisivelPct']:5.1f}% "
            f"gap={m['gapTetoPx']:4d}px jogY={m['caixaJog'][1]}-{m['caixaJog'][3]} "
            f"HUD={inv(m, hud_base):5.0f}px fov={m['fov']:5.2f} "
            f"quadJ={int(m['jogDentroDoQuadro'])} quadA={int(m['advDentroDoQuadro'])}")


async def main():
    out = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox", "--mute-audio"])

        # ---------------- A) HUD do build no ar (referencia em px)
        pg = await b.new_page(viewport={"width": W, "height": H})
        await pg.goto(LIVE, wait_until="domcontentloaded", timeout=90000)
        await pg.wait_for_function("window.__jogo !== undefined", timeout=120000)
        hud = await pg.evaluate(JS_HUD)
        print("HUD no ar:", json.dumps(hud))
        out['hud'] = hud
        await pg.close()
        hud_base = hud['base'] if hud['base'] else 0.68 * H
        hud_topo = hud['topo'] if hud['topo'] else 0.124 * H
        print(f"referencia: hud-topo termina {hud_topo:.1f}px · hud-base comeca {hud_base:.1f}px (de {H})\n")

        # ---------------- B) lab: cameras.js real
        lab = await b.new_page(viewport={"width": W, "height": H})
        await lab.goto(LAB, wait_until="domcontentloaded", timeout=90000)
        await lab.wait_for_function("window.__pronto===true", timeout=180000)

        trava = await lab.evaluate(JS_LADO, 0.0)
        print(linha("TRAVA (lado, x=0)", trava['m'], hud_base))
        print("   pose", trava['pos'], trava['alvo'], trava['fov'], "\n")
        out['trava'] = trava

        casos = [
            # entrada, span, v (m/s), x0, hudBase -- painel chega pela sequencia
            # 'partida' do verde: ladoBaixo -> painel -> lado
            dict(nome="painel", entrada="ladoBaixo", span=1.40, v=0.0, x0=0.0),
            dict(nome="rasante", entrada="rasante", span=3.45, v=25.0, x0=0.0),
            dict(nome="chegada", entrada="chegada", span=1.40, v=40.0, x0=0.0),
        ]
        for c in casos:
            r = await lab.evaluate(JS_TAKE, {**c, "hudBase": hud_base})
            out[c['nome']] = r
            print(f"=== {c['nome']}  (v={c['v']} m/s, x0={c['x0']})")
            for bl in r['blocos']:
                if not bl['passos']:
                    continue
                m = bl['heroi']
                print(f"  plano {bl['plano']:10s} t {bl['t0']:.2f}s  {bl['passos']:3d} quadros")
                print("     " + linha("  heroi(max largura)", m, hud_base) +
                      f"  t={bl['heroiT']}s x={bl['heroiX']}m")
                print(f"     largura {bl['largMin']:.1f}%..{bl['largMax']:.1f}% · "
                      f"invHUD max {inv(bl['heroi'], hud_base):.0f}px · "
                      f"dentro do quadro sempre={bl['dentroSempre']} · "
                      f"rival vis min={bl['rivalVisMin']:.0f}% gap min={bl['gapMin']}px")
            f = r['final']
            print(f"  VOLTA  {linha('lado depois', f['m'], hud_base)}  t={f['t']}s x={f['x']}m")
            print(f"     pose {f['pos']} alvo {f['alvo']} fov {f['fov']}")
            d = max(abs(f['pos'][0] - trava['pos'][0]), abs(f['pos'][1] - trava['pos'][1]),
                    abs(f['pos'][2] - trava['pos'][2]), abs(f['alvo'][1] - trava['alvo'][1]),
                    abs(f['alvo'][2] - trava['alvo'][2]), abs(f['fov'] - trava['fov']))
            print(f"     delta vs pose travada: {d:.4f} (jitter de mao incluso)")
            print()

        await b.close()
        json.dump(out, open("/root/arrancada/_teste/prova_takes.json", "w"), indent=1)

asyncio.run(main())
