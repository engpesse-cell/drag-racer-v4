import asyncio, json, sys
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/_lab-inercia/?qa=1"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1440, "height": 900})
        erros, cons = [], []
        pg.on("console", lambda m: (erros if m.type == "error" else cons).append(m.text[:300]))
        pg.on("pageerror", lambda e: erros.append("PAGEERROR " + str(e)[:300]))
        await pg.goto(URL, wait_until="load")
        await pg.wait_for_timeout(2500)

        info = await pg.evaluate("""() => ({
            lab: !!window.LabInercia, hud: !!window.HUD,
            hudRaiz: document.querySelectorAll('#hud').length,
            hudBase: document.querySelectorAll('.hud-base').length,
            hudOn: !!(document.getElementById('hud')||{}).className,
            canvasTac: document.querySelectorAll('.hud-rel canvas').length,
            marcha: (document.querySelector('.hud-marcha')||{}).textContent,
            aviso3d: window.__lab ? window.__lab.estado3d() : null,
            rodas: window.__lab ? window.__lab.rodas : null,
            quadro: window.__lab ? window.__lab.quadro() : null,
            three: window.THREE ? THREE.REVISION : null,
            gltf: !!(window.THREE && THREE.GLTFLoader),
            motorlab: !!window.MotorLab
        })""")
        print("INFO", json.dumps(info, ensure_ascii=False))

        # ---------------- física determinística
        testes = {}
        testes["parado"] = await pg.evaluate("() => { LabInercia.reset(); return window.__lab.medir(1,0.002,{pedal:0}); }")
        testes["largada_5s"] = await pg.evaluate("() => { LabInercia.reset(); LabInercia.P.modo='dct'; return window.__lab.medir(2500,0.002,{pedal:1}); }")
        testes["0a100"] = await pg.evaluate("""() => {
            LabInercia.reset(); LabInercia.P.modo='dct';
            LabInercia.ent.pedal=1;
            for (let i=0;i<20000;i++){ LabInercia.S.__x=0; LabInercia.passo(0.002);
              // troca automática do DCT não existe: sobe marcha no ponto de troca, como o piloto
              if (LabInercia.S.emTroca<=0 && LabInercia.S.marcha>0 &&
                  LabInercia.S.wMot*60/(2*Math.PI) > LabInercia.pontoTroca() &&
                  LabInercia.S.marcha < 7) LabInercia.sobe();
              if (LabInercia.S.v*3.6 >= 100) return {t:+(LabInercia.S.t).toFixed(2), marcha:LabInercia.S.marcha};
            }
            return {t:null, kmh:+(LabInercia.S.v*3.6).toFixed(1)};
        }""")
        testes["0a200"] = await pg.evaluate("""() => {
            LabInercia.reset(); LabInercia.P.modo='dct'; LabInercia.ent.pedal=1;
            for (let i=0;i<60000;i++){ LabInercia.passo(0.002);
              if (LabInercia.S.emTroca<=0 && LabInercia.S.marcha>0 &&
                  LabInercia.S.wMot*60/(2*Math.PI) > LabInercia.pontoTroca() &&
                  LabInercia.S.marcha < 7) LabInercia.sobe();
              if (LabInercia.S.v*3.6 >= 200) return {t:+(LabInercia.S.t).toFixed(2), marcha:LabInercia.S.marcha, rpm:Math.round(LabInercia.S.wMot*60/(2*Math.PI))};
            }
            return {t:null, kmh:+(LabInercia.S.v*3.6).toFixed(1)};
        }""")
        testes["freio_120"] = await pg.evaluate("""() => {
            LabInercia.reset(); LabInercia.P.modo='dct'; LabInercia.ent.pedal=1;
            for (let i=0;i<60000;i++){ LabInercia.passo(0.002);
              if (LabInercia.S.emTroca<=0 && LabInercia.S.marcha>0 &&
                  LabInercia.S.wMot*60/(2*Math.PI) > LabInercia.pontoTroca() &&
                  LabInercia.S.marcha < 7) LabInercia.sobe();
              if (LabInercia.S.v*3.6 >= 120) break; }
            const t0 = LabInercia.S.t, x0 = LabInercia.S.x, v0 = LabInercia.S.v;
            LabInercia.ent.pedal=0; LabInercia.ent.freio=1;
            for (let i=0;i<20000;i++){ LabInercia.passo(0.002); if (LabInercia.S.v < 0.1) break; }
            return {v0_kmh:+(v0*3.6).toFixed(1), tempo_s:+(LabInercia.S.t-t0).toFixed(2),
                    dist_m:+(LabInercia.S.x-x0).toFixed(1)};
        }""")
        testes["burnout"] = await pg.evaluate("""() => {
            LabInercia.reset(); LabInercia.P.modo='dct'; LabInercia.S.marcha=1;
            LabInercia.ent.freio=1; LabInercia.ent.pedal=1;
            for (let i=0;i<1500;i++) LabInercia.passo(0.002);   // 3 s
            return {kmh:+(LabInercia.S.v*3.6).toFixed(1), rpm:Math.round(LabInercia.S.wMot*60/(2*Math.PI)),
                    slip:+LabInercia.S.slip.toFixed(2), temp:+LabInercia.S.temp.toFixed(1)};
        }""")
        testes["determinismo"] = await pg.evaluate("""() => {
            function roda(){ LabInercia.reset(); LabInercia.P.modo='dct'; LabInercia.ent.pedal=1;
              for (let i=0;i<5000;i++){ LabInercia.passo(0.002);
                if (LabInercia.S.emTroca<=0 && LabInercia.S.marcha>0 &&
                    LabInercia.S.wMot*60/(2*Math.PI) > LabInercia.pontoTroca() &&
                    LabInercia.S.marcha<7) LabInercia.sobe(); }
              return +LabInercia.S.v.toFixed(6); }
            const a = roda(), b = roda();
            return {a, b, igual: a===b};
        }""")
        print("FISICA", json.dumps(testes, ensure_ascii=False, indent=1))

        # ---------------- som (precisa de gesto): clica em ligar som
        await pg.click("#bt-som")
        await pg.wait_for_timeout(6000)
        som = await pg.evaluate("""() => ({ pronto: !!(window.__lab && window.__lab.som.pronto),
            ligado: !!(window.__lab && window.__lab.som.ligado),
            erro: (window.__lab && window.__lab.som.erro) || '',
            estado: window.MotorLab ? MotorLab.estado() : null })""")
        print("SOM", json.dumps(som, ensure_ascii=False))

        # ---------------- rodar 3 s com acelerador (via teclado) e telemetria
        await pg.keyboard.down("Space")
        await pg.wait_for_timeout(3000)
        await pg.keyboard.up("Space")
        tel = await pg.evaluate("() => window.__lab.telemetria(600)")
        n = len(tel)
        if n:
            print("TELEMETRIA", json.dumps({"amostras": n, "primeira": tel[0], "ultima": tel[-1]}, ensure_ascii=False))
        som2 = await pg.evaluate("() => ({estado: window.MotorLab ? MotorLab.estado() : null, som: window.__lab.som})")
        print("SOM2", json.dumps(som2, ensure_ascii=False))
        await pg.screenshot(path="/root/lab-cru/_qa_lab_inercia.png")
        print("ERROS", json.dumps(erros[:12], ensure_ascii=False))
        await b.close()

asyncio.run(main())
