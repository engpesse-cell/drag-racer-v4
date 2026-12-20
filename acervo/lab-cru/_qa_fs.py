import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=fs", wait_until="load")
        await pg.wait_for_timeout(2000)
        r = await pg.evaluate("""async () => {
          const out = {};
          const w = new Worker('/_lab-inercia/motor_worker2.js?v=' + Date.now());
          w.onmessage = e => { const d = e.data || {};
            if (d.type === 'ready') { out.ok = true; out.diag = d.info && d.info.diag; }
            if (d.type === 'erro') { out.erro = d.erro; out.diag = d.diag; } };
          w.postMessage({ cmd: 'boot', carro: 'ferrari', tent: 0 });
          await new Promise(r => setTimeout(r, 30000));
          return out;
        }""")
        print(json.dumps(r, ensure_ascii=False)[:900])
        await b.close()
asyncio.run(main())
