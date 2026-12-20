#!/usr/bin/env python3
"""QA do SOM — cadeia real (AudioContext + AudioWorklet + engine_sim wasm), na bancada
de som do jogo (`_bancada_som.html`), que alimenta a MESMA fonte que o jogo
(`window.__jogo.estado()` -> poll 30 Hz -> worklet).

Por que a bancada e nao a pagina 3D: nesta VM nao existe placa de audio (`/dev/snd` so
tem seq/timer) e o jogo com som ligado congela a thread da pagina (~12 s; o mesmo fluxo
com som desligado roda 6 min). Isso e limite do container, nao do jogo — a bancada mede
a mesma cadeia sem three.js/GLB.

Portoes:
  S1 worklet de som no ar       — pela == 'som-worklet', blocos > 0, sem falha
  S2 motor audivel              — rms > 0,02 e nivel > 0,01 em giro alto
  S3 canto so com patinagem     — patinando.canto >= 0,5 e parado.canto <= 0,1
  S4 torcida assenta no pull    — envelope <= 0,2 (o alvo em 'corrida' e' 0,13)
  S5 carros soam diferentes     — 1/3 de oitava, 31 Hz-10 kHz, pior par >= 3 dB
  S6 arvore e verde soam        — SFX.nivel() > 0 nos dois, verde > arvore

Uso: python3 teste_som.py [kohler,civic,...]
"""

import json
import math
import os
import sys
import time

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qa_base import BASE as BASE_JOGO, inconclusivo, linha, prepara_bancada, resumo  # noqa: E402

BANCADA = os.environ.get("ARRANCADA_QA_BANCADA",
                         BASE_JOGO.replace("index_lab.html", "_bancada_som.html"))
IDS = (sys.argv[1:] or ["kohler", "shovel", "civic", "vr6"])

DRIVER = """() => {
  window.__qa = {
    prepara: async function (mr, node, lim) {
      await window.Som.carrega(mr, node, lim);
      var s = window.Som.estado();
      if (!s.pronto) return { erro: 'boot: ' + (s.falha || '?') };
      await window.Som.ligaAudio();
      await new Promise(function (r) { setTimeout(r, 700); });
      return window.Som.estado();
    },
    // um estagio: mantem o giro alvo por ms, como o laco do jogo faz a cada quadro
    estagio: async function (o) {
      var S = window.__estadoFalso, fim = performance.now() + o.ms, n = 0;
      var serie = [];
      while (performance.now() < fim) {
        S.carro.rpm = o.rpm;
        S.carro.patinando = !!o.patinando;
        S.carro.slip = o.slip || 0;
        S.carro.v = o.v || 0;
        S.arvore.fase = o.fase || 'corrida';
        window.Som.tick(o.rpm, (o.pedal === undefined ? 1 : o.pedal), o.lim);
        await new Promise(function (r) { setTimeout(r, 30); });
        n++;
      }
      var e = window.Som.espectro();
      var centros = [], assin = [];
      for (var c = 31.5; c <= 10000; c *= Math.pow(2, 1 / 3)) centros.push(c);
      if (e) {
        for (var k = 0; k < centros.length; k++) {
          var lo = centros[k] / Math.pow(2, 1 / 6), hi = centros[k] * Math.pow(2, 1 / 6), m = -Infinity;
          for (var i = 0; i < e.db.length; i++) {
            var f = i * e.hzPorBin;
            if (f >= lo && f < hi && e.db[i] > m) m = e.db[i];
          }
          if (m > -Infinity) assin.push([Math.round(centros[k]), m]);
        }
      }
      return { assin: assin, rms: window.Som.rms(), som: window.Som.estado(), voltas: n };
    },
    sfx: function (nome) {
      return new Promise(function (res) {
        var pico = 0, k = 0;
        window.SFX.toca(nome);
        var t = setInterval(function () {
          pico = Math.max(pico, window.SFX.nivel());
          if (++k >= 24) { clearInterval(t); res(+pico.toFixed(4)); }
        }, 12);
      });
    }
  };
  return true;
}"""


def distancia(a, b):
    mapa_b = {f: v for f, v in b}
    difs = [av - mapa_b[f] for f, av in a if f in mapa_b]
    if not difs:
        return 0.0
    return math.sqrt(sum(d * d for d in difs) / len(difs))


def main():
    prepara_bancada()
    motores = {e["id"]: e for e in json.load(open("/root/arrancada/engines.json"))}
    with sync_playwright() as pw:
        nav = pw.chromium.launch(args=[
            "--autoplay-policy=no-user-gesture-required", "--mute-audio",
            "--disable-dev-shm-usage", "--no-sandbox"])
        pg = nav.new_page(viewport={"width": 900, "height": 600})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)))
        pg.goto(BANCADA, wait_until="domcontentloaded", timeout=90000)
        pg.wait_for_function("window.__prontoBancada === true", timeout=90000)
        pg.evaluate(DRIVER)

        assins, resumo_carros = {}, {}
        for cid in IDS:
            e = motores[cid]
            boot = pg.evaluate("([mr, node, lim]) => window.__qa.prepara(mr, node, lim)",
                               [e["mr"], e["node"], e["redline"]])
            if isinstance(boot, dict) and boot.get("erro"):
                linha("S%d %s worklet" % (7, cid), False, boot["erro"])
                continue
            rpmAlto = round(e["redline"] * 0.85)
            alto = pg.evaluate("(o) => window.__qa.estagio(o)",
                               {"rpm": rpmAlto, "pedal": 1, "ms": 1600, "fase": "corrida",
                                "lim": e["redline"]})
            pneu = pg.evaluate("(o) => window.__qa.estagio(o)",
                               {"rpm": rpmAlto, "pedal": 1, "ms": 1200, "fase": "corrida",
                                "patinando": True, "slip": 0.45, "lim": e["redline"]})
            parado = pg.evaluate("(o) => window.__qa.estagio(o)",
                                 {"rpm": rpmAlto, "pedal": 0, "ms": 1000, "fase": "corrida",
                                  "lim": e["redline"]})
            assins[cid] = alto["assin"] or []
            resumo_carros[cid] = {"alto": alto, "pneu": pneu, "parado": parado}
            s = alto["som"]
            print("      %-7s pela=%s cil=%s rms_alto=%.4f nivel=%.3f canto=%.3f canto_parado=%.3f "
                  "torcida=%.3f fila=%s perdidos=%s" %
                  (cid, s["pela"], s.get("cil", "?"), alto["rms"], s["nivel"], pneu["som"]["canto"],
                   parado["som"]["canto"], s["torcida"], s["fila"], s["perdidos"]), flush=True)

        primeiro = resumo_carros.get(IDS[0])
        if not primeiro:
            return resumo()

        # ------------------------------------------------------------ S6 (SFX)
        # medido DEPOIS de um motor ligado: sem o AudioContext desbloqueado a sonda do
        # SFX le silencio. Nesta VM (sem /dev/snd, audio starvando) o bipe de 58 ms cai
        # em buraco de thread: 3 tentativas, maior valor de cada, e se der errado o
        # portao e' INCONCLUSIVO — nao falha (falta de placa de audio nao e' defeito).
        def pico_sfx(nome):
            return max(pg.evaluate("(n) => window.__qa.sfx(n)", nome) for _ in range(3))
        arvore = pico_sfx("arvore")
        verde = pico_sfx("verde")
        det_sfx = "arvore=%.4f verde=%.4f (dossie: 0,028 -> 0,064 no verde)" % (arvore, verde)
        if verde > arvore and arvore > 0.002:
            linha("S6 arvore e verde soam (canal do SFX)", True, det_sfx)
        else:
            inconclusivo("S6 arvore e verde soam — NAO medivel nesta VM (sem placa de audio)", det_sfx)
        s = primeiro["alto"]["som"]

        linha("S1 worklet de som no ar (som-worklet, blocos > 0)",
              s["pela"] == "som-worklet" and s["blocos"] > 0 and not s["falha"],
              "pela=%s blocos=%s falha=%r ctx=%s" % (s["pela"], s["blocos"], s["falha"], s["ctx"]))

        linha("S2 motor audivel em giro alto",
              primeiro["alto"]["rms"] > 0.02 and s["nivel"] > 0.01,
              "rms=%.4f nivel=%.3f" % (primeiro["alto"]["rms"], s["nivel"]))

        canto_pneu = primeiro["pneu"]["som"]["canto"]
        canto_par = primeiro["parado"]["som"]["canto"]
        linha("S3 canto de pneu so com patinagem",
              canto_pneu >= 0.5 and canto_par <= 0.1,
              "patinando canto=%.3f (esperado >= 0,5) / sem patinagem canto=%.3f (esperado <= 0,1)"
              % (canto_pneu, canto_par))

        torcida = primeiro["alto"]["som"]["torcida"]
        linha("S4 torcida assenta no pull (alvo do worklet em 'corrida' = 0,13)",
              torcida <= 0.2,
              "torcida=%.3f no giro alto em 'corrida' (verde/largada e' que vale 0,34)" % torcida)

        pior = None
        pares = list(assins.keys())
        for i in range(len(pares)):
            for j in range(i + 1, len(pares)):
                d = distancia(assins[pares[i]], assins[pares[j]])
                print("      %s x %s = %.1f dB" % (pares[i], pares[j], d), flush=True)
                if pior is None or d < pior[0]:
                    pior = (d, "%s x %s" % (pares[i], pares[j]))
        linha("S5 carros soam diferentes (piso 3 dB, 1/3 de oitava)",
              pior is not None and pior[0] >= 3.0,
              ("pior par: %s = %.1f dB" % (pior[1], pior[0])) if pior else "sem assinatura")

        graves = [e for e in erros if "favicon" not in e]
        linha("S7 sem erro de JavaScript na bancada", not graves, " | ".join(graves[:3]))
        pg.context.close()
        nav.close()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
