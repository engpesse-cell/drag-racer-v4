import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        # A) lab ANTIGO (motor_main.js + motor_worker.js originais)
        pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab/?qa=ab", wait_until="load")
        await pg.wait_for_timeout(5000)
        await pg.evaluate("() => { if (window.MotorLab) { MotorLab.boot('ferrari'); MotorLab.ligaAudio(null); } }")
        await pg.wait_for_timeout(9000)
        a = await pg.evaluate("() => window.MotorLab ? MotorLab.estado() : null")
        print("A) lab antigo:", json.dumps({k:a.get(k) for k in ('pronto','falhou','blocos','rpmSim','ctx')} if a else None, ensure_ascii=False))
        await pg.close()
        # B) mesmo pacote, mesmo worker, mas com o locateFile com query (como no meu)
        pg2 = await b.new_page()
        await pg2.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=ab2", wait_until="load")
        await pg2.wait_for_timeout(2000)
        r = await pg2.evaluate("""async () => {
          const out = {};
          const w = new Worker('/_lab/motor_worker.js?v=testeA');
          w.onmessage = e => { const d = e.data || {};
            if (d.type === 'ready') { out.ok = true; out.info = d.info; }
            if (d.type === 'erro') { out.erro = d.erro; } };
          w.postMessage({ cmd: 'boot', carro: 'ferrari' });
          await new Promise(r => setTimeout(r, 25000));
          out.recebeu = Object.keys(out).length > 0;
          return out;
        }""")
        print("B) worker original via lab novo:", json.dumps(r, ensure_ascii=False)[:400])
        await pg2.close()
        await b.close()
asyncio.run(main())
