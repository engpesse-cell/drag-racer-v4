import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=theme", wait_until="load")
        await pg.wait_for_timeout(1500)
        r = await pg.evaluate("""async () => {
          await new Promise((res, rej) => { const s = document.createElement('script');
            s.src = '/engine_sim.js?v=th'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
          const mod = await createEngineSim({ locateFile: f => '/' + f, print: ()=>{}, printErr: ()=>{} });
          await new Promise(r => setTimeout(r, 2500));
          const ler = (p) => { try { return mod.FS.readFile(p, {encoding:'utf8'}); } catch(e) { return 'ERRO ' + e; } };
          return { theme: ler('/assets/themes/default.mr'), main: ler('/assets/main.mr') };
        }""")
        print("=== default.mr ===")
        print(r["theme"])
        print("=== main.mr ===")
        print(r["main"])
        await b.close()
asyncio.run(main())
