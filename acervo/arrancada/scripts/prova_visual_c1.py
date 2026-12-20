#!/usr/bin/env python3
"""prova_visual_c1.py — o mourão de ombreira existe mas aparece? Foto alta, ao lado
da pista, em x=402, olhando para trás: se os postes brancos não estiverem na imagem,
eles estão fora do quadro ou tapados pelo guard-rail (defeito, não gosto)."""
import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/_qa_c1.html?f=cenario.js"

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": 1100, "height": 620})
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_function("() => window.__pronto === true || window.__erro", timeout=90000)

    info = pg.evaluate("""() => {
      window.__medir(402);
      const r = window.__renderer, cam = window.__camera || (r && r.__cam) || null;
      // acha os mourões na cena: InstancedMesh com nome 'mourao'
      const achados = [];
      (window.__cena || (r && r.__cena) || {}) && 0;
      const sc = window.__cenario_scene || window.__sc || null;
      return { temRenderer: !!r, temCamera: !!cam, temCena: !!sc,
               chaves: Object.keys(window).filter(k => /cena|cam|scen|cep/i.test(k)).slice(0, 20) };
    }""")
    print(json.dumps(info, ensure_ascii=False))

    # camera alta e lateral, olhando para frente a partir de x=402
    ok = pg.evaluate("""() => {
      const r = window.__renderer; const cam = window.__cam;
      if (!cam) return 'sem camera';
      window.__medir(402);
      cam.position.set(402 - 22, 9, 15);
      cam.lookAt(402 + 40, 0, -3);
      cam.updateMatrixWorld(true);
      if (r && r.render) r.render(window.__cena, cam);
      return 'ok';
    }""")
    print("camera:", ok)
    pg.wait_for_timeout(600)
    pg.screenshot(path="/root/arrancada/conhecimento/c1-prova_poste_402.png")
    print("erros:", erros[:3])
    b.close()
