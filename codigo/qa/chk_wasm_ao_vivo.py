#!/usr/bin/env python3
"""chk_wasm_ao_vivo.py — prova que o engine_sim publicado NO AR carrega um motor de verdade
e responde a es_set_inlet (a função nova). Roda no contexto da própria página do site.

Uso: python3 qa/chk_wasm_ao_vivo.py [https://bancada.listerfy.com.br]
"""
import asyncio, sys, json
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'https://bancada.listerfy.com.br'
MR = '/engines/atg-video-2/01_subaru_ej25_eh.mr'
NODE = 'subaru_ej25'

JS = """
async ([mr, node]) => {
  if (!window.createEngineSim) {
    await new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = '/engine_sim.js';
      s.onload = res; s.onerror = () => rej(new Error('engine_sim.js nao carregou'));
      document.head.appendChild(s);
    });
  }
  const mod = await createEngineSim({ locateFile: (f) => '/' + f });
  const txt = await (await fetch(mr)).text();
  mod.FS.writeFile('/assets/motor.mr', txt);
  mod.FS.writeFile('/assets/web_main.mr',
    'import "engine_sim.mr"\\nimport "themes/default.mr"\\nimport "motor.mr"\\n' +
    'use_default_theme()\\nset_engine(' + node + '())\\n');
  const ok = mod.ccall('es_load', 'number', ['string', 'string'], ['/assets/motor.mr', '/assets/web_main.mr']);
  const out = { load: ok, erro: mod.ccall('es_error', 'string', [], []) };
  if (!ok) return out;
  const ptr = mod._malloc(1024 * 4);
  mod.ccall('es_set_sim_freq', 'number', ['number'], [4500]);
  mod.ccall('es_ignition', null, ['number'], [1]);
  mod.ccall('es_set_dyno', null, ['number', 'number'], [1, 3000]);
  mod.ccall('es_set_throttle', null, ['number'], [1.0]);
  mod.ccall('es_starter', null, ['number'], [1]);
  for (let i = 0; i < 60; i++) mod.ccall('es_render', 'number', ['number', 'number'], [ptr, 1024]);
  mod.ccall('es_starter', null, ['number'], [0]);
  const ler = () => ({
    rpm: Math.round(mod.ccall('es_rpm', 'number', [], [])),
    map: +(mod.ccall('es_map_pa', 'number', [], []) / 1e5).toFixed(3),
    p_in: Math.round(mod.ccall('es_get_inlet_pa', 'number', [], [])),
    t_in: +mod.ccall('es_get_inlet_c', 'number', [], []).toFixed(1)
  });
  for (let i = 0; i < 200; i++) mod.ccall('es_render', 'number', ['number', 'number'], [ptr, 1024]);
  const aspirado = ler();
  mod.ccall('es_set_inlet', null, ['number', 'number'], [206325, 50]);
  for (let i = 0; i < 200; i++) mod.ccall('es_render', 'number', ['number', 'number'], [ptr, 1024]);
  const comBoost = ler();
  return { load: ok, aspirado, comBoost, temSetInlet: typeof mod.ccall === 'function' };
}
"""

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        pg = await b.new_page()
        erros = []
        pg.on('pageerror', lambda e: erros.append(str(e)))
        await pg.goto(BASE + '/', wait_until='load', timeout=60000)
        try:
            r = await pg.evaluate(JS, [MR, NODE])
        except Exception as e:
            print('FALHOU:', str(e)[:300]); await b.close(); return
        print('engine_sim.js no ar · es_load =', r.get('load'), '· erro =', repr(r.get('erro')))
        if r.get('load') == 1:
            a, c = r['aspirado'], r['comBoost']
            print(f"aspirado : rpm {a['rpm']:5d} | MAP {a['map']:.3f} bar | admissao {a['p_in']} Pa / {a['t_in']} C")
            print(f"com boost: rpm {c['rpm']:5d} | MAP {c['map']:.3f} bar | admissao {c['p_in']} Pa / {c['t_in']} C")
            print(f"-> MAP subiu {(c['map']-a['map']):+.3f} bar (comando +1,04)")
        print('pageerror:', len(erros))
        await b.close()

asyncio.run(main())
