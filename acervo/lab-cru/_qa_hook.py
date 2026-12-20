import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=hook", wait_until="load")
        await pg.wait_for_timeout(3000)
        out = await pg.evaluate("""async () => {
          const r = { chamouGetPreloaded: false, bytes: 0, es_load: null, erro: null, nome: null };
          // baixa o .data eu mesmo (com verificação de tamanho) e entrego ao Emscripten
          const resp = await fetch('/engine_sim.data', { cache: 'force-cache' });
          const buf = await resp.arrayBuffer();
          r.bytes = buf.byteLength;
          let mod;
          try {
            mod = await createEngineSim({
              locateFile: f => '/' + f,
              print: () => {}, printErr: () => {},
              getPreloadedPackage: function (nome, tam) {
                r.chamouGetPreloaded = true;
                r.nomePacote = nome; r.tamEsperado = tam;
                return buf;
              }
            });
          } catch (e) { r.erro = 'create: ' + String(e); return r; }
          try {
            mod.FS.chdir('/');
            const mr = 'engines/atg-video-2/08_ferrari_f136_v8.mr';
            const t = await (await fetch('/' + mr)).text();
            try { mod.FS.mkdirTree('/assets/engines/atg-video-2'); } catch (e) {}
            mod.FS.writeFile('/assets/' + mr, t);
            mod.FS.writeFile('/assets/web_main.mr', 'import "engine_sim.mr"\\nimport "themes/default.mr"\\nimport "' + mr + '"\\nuse_default_theme()\\nset_engine(f136_v8())\\n');
            r.temEngineSimMr = (function(){ try { mod.FS.stat('/engine_sim.mr'); return true; } catch(e) { return false; } })();
            r.es_load = mod.ccall('es_load', 'number', ['string','string'], ['/assets/' + mr, '/assets/web_main.mr']);
            r.erro = mod.ccall('es_error', 'string', [], []);
            r.nome = r.es_load ? mod.ccall('es_name','string',[],[]) : null;
            r.redline = r.es_load ? mod.ccall('es_redline','number',[],[]) : null;
          } catch (e) { r.erro = 'load: ' + String(e); }
          return r;
        }""")
        print(json.dumps(out, ensure_ascii=False, indent=1))
        await b.close()
asyncio.run(main())
