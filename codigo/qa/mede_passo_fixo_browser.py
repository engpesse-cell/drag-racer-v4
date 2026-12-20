#!/usr/bin/env python3
"""mede_passo_fixo_browser.py — PORTAO "passo fixo da simulacao" medido no JOGO (Chromium).

O que faz: abre o jogo em /root/arrancada servido local, espera o 3D, escolhe o carro, larga
e dirige o laco `loop()` do jogo com o RELOGIO VIRTUAL: requestAnimationFrame e' trocado antes
do primeiro script, e cada "quadro" avanca o tempo em 1000/fps ms exatos. Assim o fps e' o
mesmo nos dois regimes (30 e 60) independente da maquina — e o render (SwiftShader) nao
contamina o numero.

VARIAVEIS COMPARADAS (A/B no MESMO caminho de codigo):
  fixo  = jogo.js de hoje (acumulador + PASSO 2 ms)      + fisica.js de hoje (acumulador 2 ms)
  quadro= comportamento antigo: jogo.js chama simula(dt) UMA vez por quadro com o dt do quadro
          (patch aplicado por rota, o arquivo em disco nao e' tocado).

Mede, a partir do VERDE da arvore:
  ET 60 pes (18,288 m), distancia em 10 s, e a diferenca % entre 30 e 60 fps.
Uso: python3 qa/mede_passo_fixo_browser.py [--url http://127.0.0.1:8811/index.html]
"""
import sys, json, subprocess, time, threading, http.server, socketserver, functools, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---------------------------------------------------------------- servidor local
class SemLog(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

def sobe_servidor(porta=8811):
    h = functools.partial(SemLog, directory=RAIZ)
    socketserver.TCPServer.allow_reuse_address = True
    try:
        srv = socketserver.ThreadingTCPServer(("127.0.0.1", porta), h)
    except OSError:
        return None          # porta ja servindo o mesmo diretorio (execucao anterior)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv

# ---------------------------------------------------------------- JS injetado antes de tudo
INIT = r"""
window.__rafQ = []; window.__vnow = 0; window.__frames = 0; window.__frameErr = null;
window.__rafId = 0;
// RELOGIO UNICO: o boot do jogo chama loop(performance.now()) uma vez; se performance.now()
// fosse o relogio real e os quadros viessem do relogio virtual, o 1o dt sairia NEGATIVO.
window.performance.now = function () { return window.__vnow; };
window.requestAnimationFrame = function (cb) { window.__rafQ.push(cb); return ++window.__rafId; };
window.cancelAnimationFrame = function () {};
window.__driveFrame = function (dtMs) {
  window.__vnow += dtMs;
  var q = window.__rafQ; window.__rafQ = [];
  for (var i = 0; i < q.length; i++) {
    try { q[i](window.__vnow); } catch (e) { window.__frameErr = String(e && (e.stack || e)); }
  }
  window.__frames++;
  return q.length;
};
"""

# patch do comportamento ANTIGO: um passo de fisica por quadro, com o dt do quadro
ANTES_LOOP = """    acc += dt;
    var passos = 0;
    while (acc >= PASSO && passos < 160) { simula(PASSO); acc -= PASSO; passos++; }
    if (passos >= 160) acc = 0;"""
DEPOIS_LOOP = """    simula(dt);"""
assert ANTES_LOOP in open(os.path.join(RAIZ, "jogo.js"), encoding="utf-8").read(), \
    "o laco de passo fixo nao esta em jogo.js — variante 'quadro' nao pode ser montada"

DRIVE = r"""
async (op) => {
  // op = {carro, fps, segundos, dist}
  const out = { carro: op.carro, fps: op.fps, erro: null, framesVerde: 0, series: [],
                estadoFinal: null, carroReal: null, marchas: [], tSim: 0, fpsMedido: null };
  function est() { return window.__jogo.estado(); }
  window.__jogo.distancia(op.dist);              // pista longa: a corrida nao termina antes dos 10 s
  window.__jogo.escolhe(op.carro);
  if (est().estado !== 'largada') { out.erro = 'nao entrou em largada: ' + est().estado; return out; }
  out.carroReal = est().carro ? est().carro : null;

  const dtMs = 1000 / op.fps;
  let g = 0;
  // 1) arvore: pedal em zero (encostar antes do verde = foul)
  while (est().estado === 'largada' && g++ < 20000) window.__driveFrame(dtMs);
  out.framesVerde = g;
  if (est().estado !== 'corrida') { out.erro = 'nao saiu de largada: ' + est().estado + ' err=' + window.__frameErr; return out; }

  // 2) no verde: pe' no fundo (o jogador larga quando a arvore abre)
  window.__jogo.gas(true);

  // 3) amostra por QUADRO usando o TEMPO DE CORRIDA da propria fisica (tVerde), nao o relogio
  const amostras = [];
  let s60 = null;
  const cfg = est().cfg;
  const troca = cfg && cfg.trocaEm ? cfg.trocaEm : [];
  let pedidaEm = -1;
  while (g++ < 40000) {
    const e = est();
    const c = e.carro;
    if (e.s60 !== null && e.s60 !== undefined) s60 = e.s60;
    amostras.push([e.tempo, c.x, c.v, c.marcha, Math.round(c.rpm)]);
    if (e.estado !== 'corrida') { out.estadoFinal = e.estado; break; }
    if (e.tempo >= op.segundos) break;
    // CAIXA: o jogo nao troca sozinho — o piloto troca. Regra do rival (jogo.js) + uma
    // correcao que qualquer piloto faz: nao sobe marcha rodando em falso — o giro sobe
    // porque a roda patina, nao porque o carro anda (sem isto o carro sai de 1a aos 8.500
    // rpm com o carro parado e morre de bog na 3a, medido: 49 m em 5 s).
    if (c.emTroca <= 0 && !c.patinando && c.marcha < troca.length &&
        c.rpm > troca[c.marcha - 1] && e.tempo > pedidaEm + 0.25) {
      window.__jogo.marcha(c.marcha + 1);
      pedidaEm = e.tempo;
      out.trocas = (out.trocas || []).concat([[+e.tempo.toFixed(3), c.marcha + 1, Math.round(c.rpm)]]);
    }
    window.__driveFrame(dtMs);
    if (window.__frameErr) { out.erro = 'pageerror no loop: ' + window.__frameErr; break; }
  }
  out.s60 = s60;
  out.series = amostras;
  out.tSim = amostras.length ? amostras[amostras.length - 1][0] : 0;
  out.estadoFinal = out.estadoFinal || est().estado;
  out.marchas = amostras.map(a => a[3]);
  return out;
}
"""

def interp_cruza(series, alvo, col=1):
    """instante em que a coluna `col` cruza `alvo` (interpolacao linear entre quadros)."""
    for i in range(1, len(series)):
        a, b = series[i - 1], series[i]
        if a[col] < alvo <= b[col]:
            f = (alvo - a[col]) / (b[col] - a[col])
            return a[0] + (b[0] - a[0]) * f
    return None

def em_t(series, t):
    """x no instante t (interpolacao linear entre quadros)."""
    for i in range(1, len(series)):
        a, b = series[i - 1], series[i]
        if a[0] <= t <= b[0]:
            f = (t - a[0]) / (b[0] - a[0]) if b[0] > a[0] else 0
            return a[1] + (b[1] - a[1]) * f
    return None

def em_t4(series, t):
    """velocidade (km/h) no instante t, coluna 2 (m/s) interpolada."""
    for i in range(1, len(series)):
        a, b = series[i - 1], series[i]
        if a[0] <= t <= b[0]:
            f = (t - a[0]) / (b[0] - a[0]) if b[0] > a[0] else 0
            return (a[2] + (b[2] - a[2]) * f) * 3.6
    return None

async def roda(pg, carro, fps, segundos, dist, variante):
    await pg.add_init_script(INIT)          # relogio virtual: rAF controlado por nos
    if variante == "quadro":
        # o defeito antigo tem DUAS camadas: o laco do jogo E o acumulador do fisica.js.
        # Aqui as duas sao desfeitas por rota — os arquivos em disco nao sao tocados.
        await pg.route("**/jogo.js", lambda r: r.fulfill(
            status=200, content_type="application/javascript",
            body=open(os.path.join(RAIZ, "jogo.js"), encoding="utf-8").read().replace(ANTES_LOOP, DEPOIS_LOOP)))
        fs_body = open(os.path.join(RAIZ, "fisica.js"), encoding="utf-8").read()
        antes_fis = fs_body.replace(
            "      acumulado += dt;",
            "      acumulado += dt; if (true) { passoFixo(dt, ent || {}); acumulado = 0; return s; }")
        assert antes_fis != fs_body, "nao achei o acumulador em fisica.js"
        await pg.route("**/fisica.js", lambda r: r.fulfill(
            status=200, content_type="application/javascript", body=antes_fis))
    else:
        await pg.unroute("**/jogo.js")
        await pg.unroute("**/fisica.js")
    await pg.goto(URL, wait_until="load", timeout=60000)
    t0 = time.time()
    await pg.evaluate("() => { if (window.Jogo) window.Jogo.carrega(); }")
    # BOOT: o 3D precisa de quadros para andar (o laco/carregamento usa rAF). Dirigimos quadros
    # virtuais enquanto os scripts chegam pela rede (tempo real entre lotes).
    for _ in range(300):
        if await pg.evaluate("() => !!window.__jogo"):
            break
        await pg.evaluate("() => { for (var i = 0; i < 4; i++) if (window.__driveFrame) window.__driveFrame(16.7); }")
        await pg.wait_for_timeout(40)
    await pg.wait_for_function("() => !!window.__jogo", timeout=30000)
    boot_s = time.time() - t0
    r = await pg.evaluate(DRIVE, {"carro": carro, "fps": fps, "segundos": segundos, "dist": dist})
    r["boot_s"] = round(boot_s, 2)
    return r

async def main():
    global URL
    porta = 8811
    sobe_servidor(porta)
    time.sleep(0.4)
    URL = "http://127.0.0.1:%d/index.html" % porta
    if "--url" in sys.argv:
        URL = sys.argv[sys.argv.index("--url") + 1]

    from playwright.async_api import async_playwright
    carros = ["ferrari", "corvette"]
    regimes = [30, 60]
    # filtro opcional para rodada unica: QA_SO="fixo:ferrari:30"
    so = os.environ.get("QA_SO")
    if so:
        v, ca, f = so.split(":")
        variantes, carros, regimes = [v], [ca], [int(f)]
    else:
        variantes = ("quadro", "fixo")
    dados = {}
    for variante in variantes:
        for carro in carros:
            for fps in regimes:
                erros = []
                try:
                    async with async_playwright() as p:
                        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                                          "--ignore-gpu-blocklist",
                                                          "--autoplay-policy=no-user-gesture-required"])
                        pg = await b.new_page(viewport={"width": 900, "height": 560})
                        pg.on("pageerror", lambda e: erros.append(str(e)))
                        try:
                            r = await roda(pg, carro, fps, 10.0, 2000, variante)
                        finally:
                            await b.close()
                except Exception as e:
                    r = {"erro": "excecao: %s" % e, "series": []}
                r["pageerrors"] = erros[:5]
                s = r.get("series") or []
                r["et60_lido"] = r.pop("s60", None)          # 60 pes medido pela PROPRIA fisica
                r["et60"] = r["et60_lido"] or (interp_cruza(s, 18.288) if s else None)
                r["x10"] = em_t(s, 10.0) if s else None
                r["x5"] = em_t(s, 5.0) if s else None
                r["v10"] = em_t4(s, 10.0) if s else None     # km/h em 10 s
                r["et402"] = interp_cruza(s, 402.0) if s else None
                r["n"] = len(s)
                r.pop("series", None)
                r.pop("marchas", None)
                chave = "%s|%s|%d" % (variante, carro, fps)
                dados[chave] = r
                print("[%s] %s" % (chave, json.dumps(
                    {k: r.get(k) for k in ("et60", "x10", "n", "erro")}, ensure_ascii=False)), flush=True)

    # ------------------------------------------------------------ relatorio
    def pct(a, b):
        if a is None or b is None or not b:
            return None
        return 100.0 * (a - b) / b

    print(json.dumps(dados, ensure_ascii=False, indent=1))
    print("\n=== PASSO FIXO: ET 60 pes e distancia em 10 s, 30 x 60 fps (jogo real, relogio virtual) ===")
    print("variante | carro    | fps | ET 60 pes (s) | x 10 s (m) | x 5 s (m) | km/h 10 s | ET 402 m (s) | dif 30x60 (ET60 / x10 / ET402)")
    for variante in variantes:
        for carro in carros:
            a = dados.get("%s|%s|30" % (variante, carro), {})
            c = dados.get("%s|%s|60" % (variante, carro), {})
            dET = pct(a.get("et60"), c.get("et60"))
            dX = pct(a.get("x10"), c.get("x10"))
            dE4 = pct(a.get("et402"), c.get("et402"))
            for fps, d in ((30, a), (60, c)):
                if not d:
                    continue
                print("%-8s | %-8s | %3d | %13s | %10s | %9s | %9s | %12s | %s" % (
                    variante, carro, fps,
                    "%.3f" % d["et60"] if d.get("et60") else "--",
                    "%.2f" % d["x10"] if d.get("x10") else "--",
                    "%.2f" % d["x5"] if d.get("x5") else "--",
                    "%.0f" % d["v10"] if d.get("v10") else "--",
                    "%.3f" % d["et402"] if d.get("et402") else "--",
                    ("" if fps == 30 else "%+.2f%% / %+.2f%% / %+.2f%%" % (dET, dX, dE4))
                    if (dET is not None and dX is not None and dE4 is not None) else
                    ("" if fps == 30 else "n/d")))
    print("\nbruto:", json.dumps({k: {kk: v.get(kk) for kk in ("et60_lido", "et60", "x10", "x5", "v10", "et402", "n", "framesVerde", "estadoFinal", "erro", "pageerrors")}
                                  for k, v in dados.items()}, ensure_ascii=False, indent=1))

if __name__ == "__main__":
    import asyncio
    asyncio.run(main())
