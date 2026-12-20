import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=tree", wait_until="load")
        await pg.wait_for_timeout(1500)
        r = await pg.evaluate("""async () => {
          await new Promise((res, rej) => {
            const s = document.createElement('script');
            s.src = '/engine_sim.js?v=tree'; s.onload = res; s.onerror = rej;
            document.head.appendChild(s);
          });
          let mod = await createEngineSim({ locateFile: f => '/' + f, print: ()=>{}, printErr: ()=>{} });
          await new Promise(r => setTimeout(r, 3000));
          const tree = (p, d) => {
            let out = [];
            try {
              mod.FS.readdir(p).forEach(n => {
                if (n === '.' || n === '..') return;
                const full = (p === '/' ? '' : p) + '/' + n;
                let st = null; try { st = mod.FS.stat(full); } catch(e) {}
                out.push(full + (st && mod.FS.isDir(st.mode) ? '/' : ' (' + (st ? st.size : '?') + 'b)'));
                if (st && mod.FS.isDir(st.mode) && d > 0 && out.length < 60) out = out.concat(tree(full, d - 1));
              });
            } catch (e) { out.push('erro ' + e); }
            return out;
          };
          const ler = (p) => { try { return mod.FS.readFile(p, {encoding:'utf8'}).slice(0, 400); } catch(e) { return 'ERRO ' + e; } };
          return { main: ler('/assets/main.mr'), headless: ler('/assets/headless_main.mr'),
                   enginesAtg: tree('/assets/engines/atg-video-2', 0).slice(0,12) };
        }""")
        print(json.dumps(r, ensure_ascii=False, indent=0)[:2500])
        await b.close()
asyncio.run(main())
