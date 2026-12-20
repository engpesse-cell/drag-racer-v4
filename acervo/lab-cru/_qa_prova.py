import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1440, "height": 900})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        pg.on("console", lambda m: erros.append("CONSOLE " + m.text[:160]) if m.type == "error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=prova", wait_until="load")
        await pg.wait_for_timeout(4000)

        prova = await pg.evaluate("""() => {
          const L = LabInercia, S = L.S, P = L.P;
          const out = {};
          function largada(ateKmh, modo) {
            P.modo = modo || 'dct'; L.reset(); L.ent.pedal = 1; L.ent.freio = 0;
            for (let i = 0; i < 200000; i++) {
              L.passo(0.002);
              if (S.emTroca <= 0 && S.marcha < 7 && L.trocaPedeSubir()) L.sobe();
              if (S.v * 3.6 >= ateKmh) return { t: +S.t.toFixed(2), marcha: S.marcha,
                                                rpm: Math.round(S.wMot*60/(2*Math.PI)) };
            }
            return { t: null, kmh: +(S.v*3.6).toFixed(1) };
          }
          out.t100 = largada(100);
          out.t200 = largada(200);
          // 400 m (1/4 de milha) com trap speed
          P.modo='dct'; L.reset(); L.ent.pedal=1;
          let trap = null;
          for (let i=0;i<200000;i++){ L.passo(0.002);
            if (S.emTroca<=0 && S.marcha<7 && L.trocaPedeSubir()) L.sobe();
            if (S.x >= 402) { trap = {t:+S.t.toFixed(2), kmh:+(S.v*3.6).toFixed(1)}; break; } }
          out.q400 = trap;
          // frenagem 120 -> 0
          P.modo='dct'; L.reset(); L.ent.pedal=1;
          for(let i=0;i<200000;i++){ L.passo(0.002);
            if (S.emTroca<=0 && S.marcha<7 && L.trocaPedeSubir()) L.sobe();
            if (S.v*3.6>=120) break; }
          const x0=S.x, t0=S.t, v0=S.v; L.ent.pedal=0; L.ent.freio=1;
          for(let i=0;i<40000;i++){ L.passo(0.002); if (S.v<0.2) break; }
          out.freio120 = {tempo:+(S.t-t0).toFixed(2), dist:+(S.x-x0).toFixed(1)};
          // nitro: ganho no 0-200 com e sem
          function comNitro(on) {
            P.modo='dct'; L.reset(); L.ent.pedal=1; L.ent.nitro=on;
            for (let i=0;i<200000;i++){ L.passo(0.002);
              if (S.emTroca<=0 && S.marcha<7 && L.trocaPedeSubir()) L.sobe();
              if (S.v*3.6>=200) return {t:+S.t.toFixed(2), nitroKg:+S.nitro.toFixed(2)}; }
            return null;
          }
          out.nitroOff = comNitro(false); out.nitroOn = comNitro(true);
          // controle de tração desligado = borrachão
          P.tc = false; P.modo='dct'; L.reset(); L.ent.pedal=1;
          for (let i=0;i<1000;i++) L.passo(0.002);
          out.semTC = {kmh:+(S.v*3.6).toFixed(1), slip:+S.slip.toFixed(2), temp:Math.round(S.temp)};
          P.tc = true;
          // burnout: freio + acelerador
          P.modo='dct'; L.reset(); L.S && 0; S.marcha=1; L.ent.freio=1; L.ent.pedal=1;
          for (let i=0;i<2500;i++) L.passo(0.002);
          out.burnout = {kmh:+(S.v*3.6).toFixed(1), rpm:Math.round(S.wMot*60/(2*Math.PI)),
                         slip:+S.slip.toFixed(2), temp:Math.round(S.temp)};
          // determinismo (mesma entrada, mesmo resultado)
          function corrida(){ L.reset(); L.ent.pedal=1; L.ent.freio=0;
            for(let i=0;i<5000;i++){ L.passo(0.002); if (S.emTroca<=0 && S.marcha<7 && L.trocaPedeSubir()) L.sobe(); }
            return +S.v.toFixed(9); }
          const c1 = corrida(), c2 = corrida();
          out.determinismo = {a:c1, b:c2, igual:c1===c2};
          L.reset();
          return out;
        }""")
        print(json.dumps(prova, ensure_ascii=False, indent=1))
        # som após gesto
        await pg.click("#bt-som"); await pg.wait_for_timeout(6000)
        await pg.keyboard.down("Space"); await pg.wait_for_timeout(2500)
        som = await pg.evaluate("() => ({est: window.MotorLab ? MotorLab.estado() : null, pronto: window.__lab.som.pronto})")
        await pg.keyboard.up("Space")
        print("SOM", json.dumps(som, ensure_ascii=False))
        await pg.screenshot(path="/root/lab-cru/_qa_prova.png")
        print("ERROS", erros[:6])
        await b.close()

asyncio.run(main())
