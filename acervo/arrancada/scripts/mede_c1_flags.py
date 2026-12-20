#!/usr/bin/env python3
"""mede_c1_flags.py — prova dos DOIS flags do C1 (piso x ombro) por preset de pista.

Mesmo arquivo, mesmo ponto (x=402 m), mesmo renderer (swiftshader). Para cada preset:
  - draw calls / triângulos
  - pecas().flags  (piso/ombro eleitos)
  - pecas().visiveis (cada uma das 4 peças: cascalho, mourão, remendo, junta)

Critério da ordem do regente (21/11):
  rota66    -> piso 2 + ombro 2 ligados  (93 calls)
  litoral   -> piso 2 ligados, ombro 2 DESLIGADOS  (91 calls)
  aeroporto -> nada ligado  (89 calls)
"""
import json, sys
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/_qa_c1.html?f=cenario.js"

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": 900, "height": 900})
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_function("() => window.__pronto === true || window.__erro", timeout=90000)
    if pg.evaluate("() => window.__erro"):
        print(json.dumps({"erro": pg.evaluate("() => window.__erro"),
                          "log": pg.inner_text('#log')[-900:]}, ensure_ascii=False))
        sys.exit(2)

    out = {"arquivo": "cenario.js", "ponto_m": 402, "pistas": {}}
    for nome in ("rota66", "litoral", "aeroporto"):
        r = pg.evaluate("""(n) => {
            window.__medir(402);                 // mesmo quadro de referência
            var p = window.__pista(n);           // aplica preset + renderiza
            return { pista: p.pista, medido: p.medido, pecas: p.pecas };
        }""", nome)
        out["pistas"][nome] = r

    # prova negativa: o modo leve (celular fraco) NÃO pode ressuscitar o mourão do litoral
    out["litoral_depois_de_leve"] = pg.evaluate("""() => {
        var C = window.Cenario;
        C.pista('litoral');                      // elege piso:true ombro:false
        var antes = C.pecas();
        C.leve(true); C.leve(false);             // ida e volta do modo leve
        return { antes: antes.visiveis, depois: C.pecas().visiveis };
    }""")
    out["erros"] = erros[:5]
    print(json.dumps(out, ensure_ascii=False, indent=1))
    b.close()
