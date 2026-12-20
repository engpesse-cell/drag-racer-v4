#!/usr/bin/env python3
"""prova_lean.py — mede o carro EM CENA no build no ar (triângulos, draw calls, quadros reais).

Corrigido 17/11: a tela da garagem NÃO é do hub (`#hub [data-tela=garagem]` não existe
mais) — é a `#garagem` do index.html, montada por garagem-dom.js, com cartões `.gar-card`.
O caminho do usuário é: menu -> botão "Garagem" -> cartão do carro (clique = correr).

Uso: python3 qa/prova_lean.py [rotulo]
"""
import json
import sys
import time
from datetime import datetime, timezone

URL = "https://bancada.listerfy.com.br/"
ROTULO = sys.argv[1] if len(sys.argv) > 1 else "sem-rotulo"
SAIDA = "/root/arrancada/qa/prova_lean_%s.json" % ROTULO


def main():
    from playwright.sync_api import sync_playwright

    r = {"quando": datetime.now(timezone.utc).isoformat(timespec="seconds"),
         "url": URL, "rotulo": ROTULO}
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                    "--disable-dev-shm-usage"])
        pg = b.new_page(viewport={"width": 1280, "height": 800})
        erros, glbs = [], {}
        pg.on("pageerror", lambda e: erros.append(str(e)[:140]))

        def guarda(resp):
            u = resp.url
            if "/models/" in u and (".glb" in u or ".gltf" in u):
                try:
                    glbs[u.split("/models/")[-1]] = len(resp.body())
                except Exception:
                    pass

        pg.on("response", guarda)

        t = time.time()
        pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
        r["carrega_s"] = round(time.time() - t, 2)
        pg.wait_for_timeout(1600)
        pg.click("#hub [data-tela='login'] .hb-bt", timeout=15000)
        pg.wait_for_timeout(700)

        # menu -> Garagem (tela do index.html, não do hub)
        pg.evaluate("""() => {
            const m = document.querySelector('#hub [data-tela="menu"]');
            const b = [...m.querySelectorAll('.hb-bt')].find(x => /^Garagem/i.test(x.innerText));
            b.click();
        }""")
        pg.wait_for_timeout(900)
        r["garagem_cards"] = pg.evaluate("() => document.querySelectorAll('#garagem .gar-card').length")

        # cartão do Ferrari -> clique = pista/3D
        t = time.time()
        pg.evaluate("""() => {
            const c = [...document.querySelectorAll('#garagem .gar-card')]
                       .find(x => /Ferrari 458/i.test(x.innerText));
            c.click();
        }""")
        boot = None
        for _ in range(120):
            if pg.evaluate("() => !!window.__renderer"):
                boot = round((time.time() - t) * 1000)
                break
            pg.wait_for_timeout(250)
        r["boot3d_ms"] = boot
        r["boot_etapa"] = pg.evaluate("() => window.__bootEtapa || null")

        # espera a CENA DA PISTA (a cena do jogo tem dezenas de milhares de triângulos;
        # o palco de boot tem ~10 mil). `Jogo.estado()` fica em 'scripts-ok' neste
        # ambiente, então o sinal confiável é o tamanho da cena.
        t = time.time()
        tri = 0
        for _ in range(120):
            tri = pg.evaluate("() => window.__renderer ? window.__renderer.info.render.triangles : 0")
            if tri and tri > 50000:
                break
            pg.wait_for_timeout(250)
        r["estado_pronto"] = pg.evaluate("() => { try { return window.Jogo.estado(); } catch(e){ return null; } }")
        r["pronto_s"] = round(time.time() - t, 2)
        r["tri_na_espera"] = tri
        pg.wait_for_timeout(1500)

        def cena():
            return pg.evaluate("""() => { const r = window.__renderer;
                return r ? {tri:r.info.render.triangles, calls:r.info.render.calls,
                            frame:r.info.render.frame, geo:r.info.memory.geometries,
                            tex:r.info.memory.textures} : null; }""")

        def quadros(seg=3):
            return pg.evaluate("""(seg) => new Promise(res => {
                let n = 0; const t0 = performance.now();
                (function f(){ n++; if (performance.now() - t0 < seg*1000) requestAnimationFrame(f);
                               else res({quadros:n, ms:Math.round(performance.now()-t0)}); })();
            })""", seg)

        r["cena_ferrari"] = cena()
        q = quadros(3)
        r["quadros_3s_ferrari"] = q["quadros"]
        r["fps_ferrari"] = round(q["quadros"] / (q["ms"] / 1000), 1)
        r["estado"] = pg.evaluate("() => { try { return window.Jogo.estado(); } catch(e){ return null; } }")
        pg.screenshot(path="/tmp/prova_%s_ferrari.png" % ROTULO)

        # troca no mesmo BOOT para o Corvette
        antes_tri = (r["cena_ferrari"] or {}).get("tri") or 0
        pg.evaluate("() => { try { window.__jogo.escolhe('corvette'); } catch(e){} }")
        for _ in range(40):
            pg.wait_for_timeout(250)
            t_at = (cena() or {}).get("tri") or 0
            if t_at and abs(t_at - antes_tri) > 1000:
                break
        pg.wait_for_timeout(800)
        r["cena_corvette"] = cena()
        q2 = quadros(3)
        r["quadros_3s_corvette"] = q2["quadros"]
        r["fps_corvette"] = round(q2["quadros"] / (q2["ms"] / 1000), 1)
        pg.screenshot(path="/tmp/prova_%s_corvette.png" % ROTULO)

        r["glbs_baixados"] = glbs
        r["erros_pagina"] = erros[:6]
        b.close()

    json.dump(r, open(SAIDA, "w"), ensure_ascii=False, indent=1)
    print(json.dumps(r, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
