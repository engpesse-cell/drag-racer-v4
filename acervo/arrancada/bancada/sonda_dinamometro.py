#!/usr/bin/env python3
"""sonda_dinamometro.py — Ferrari 458 e Corvette no DINAMÔMETRO, com o corte no giro da ficha.

O dínamo é o próprio engine_sim (es_set_dyno), como no motor_worker.js. Por motor:

  * limite ARMADO: lido de volta com es_get_rev_limit depois de carregar (tem de ser ficha-90,
    o mesmo -90 de motor_worker.js:48);
  * giro SEGURADO: no dínamo acima do limite o motor não passa — medido pela frequência de
    combustão (goertzel na ordem de ignição) e pelo tremor de envelope (corte de ignição);
  * dBFS por camada na saída do worklet (mix e motor) num giro de carga;
  * clique de emenda no PCM de combustão.

Uso: python3 bancada/sonda_dinamometro.py
Saída: bancada/dinamometro.json
"""
import base64, json, time
import numpy as np
from playwright.sync_api import sync_playwright

URL = 'https://bancada.listerfy.com.br/_arrancada/_bancada_som.html?nc=%d' % int(time.time())
SAIDA = '/root/arrancada/bancada/dinamometro.json'
SR = 48000

MOTORES = [
    {'id': 'ferrari_458', 'nome': 'Ferrari 458 (F136 V8)', 'mr': 'engines/ferrari/f136_v8.mr',
     'node': 'f136_v8', 'ficha': 9000, 'cil': 8},
    {'id': 'corvette_ls', 'nome': 'Corvette Z06 (LS V8)', 'mr': 'engines/atg-video-2/07_gm_ls.mr',
     'node': 'ls_v8', 'ficha': 7000, 'cil': 8},
]

JS = r"""
async (spec) => {
  const mod = await modulo();
  const c = { id: spec.id, mr: spec.mr, node: spec.node, redline: spec.ficha };
  const info = await carregaMr(c, mod);
  const g = (f) => { try { return mod.ccall(f, 'number', [], []); } catch (e) { return null; } };
  const v = (f, a) => { try { mod.ccall(f, null, (a || []).map(() => 'number'), a || []); } catch (e) {} };
  const armado = g('es_get_rev_limit');
  const BLOCK = 1024, ptr = mod._malloc(BLOCK * 4), heap = mod.HEAPF32, base = ptr >> 2;
  const alvos = spec.alvos, saida = [];
  for (const alvo of alvos) {
    v('es_set_dyno', [1, alvo]);
    for (let i = 0; i < 60; i++) mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);
    const x = [];
    const n = Math.ceil(0.8 * 48000 / BLOCK);
    for (let k = 0; k < n; k++) {
      mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);
      for (let j = 0; j < BLOCK; j++) x.push(heap[base + j]);
    }
    // envelope de 10 ms: taxa de quedas (ignição cortando) e CV
    const W = 480, env = [];
    for (let i = 0; i + W <= x.length; i += W) {
      let q = 0, pk = 0;
      for (let j = i; j < i + W; j++) { q += x[j] * x[j]; const a = Math.abs(x[j]); if (a > pk) pk = a; }
      env.push(Math.sqrt(q / W));
    }
    const med = env.slice().sort((a, b) => a - b)[Math.floor(env.length / 2)] || 1e-9;
    const quedas = env.filter(e => e < 0.5 * med).length;
    const mu = env.reduce((a, b) => a + b, 0) / env.length;
    const sd = Math.sqrt(env.reduce((a, b) => a + (b - mu) * (b - mu), 0) / env.length);
    let sq = 0, pk = 0;
    for (const s of x) { sq += s * s; const a = Math.abs(s); if (a > pk) pk = a; }
    const gtz = (f) => {
      const w = 2 * Math.PI * f / 48000, cw = Math.cos(w), sw = Math.sin(w);
      let s0 = 0, s1 = 0, s2 = 0;
      for (let i = 0; i < x.length; i++) { s0 = x[i] + 2 * cw * s1 - s2; s2 = s1; s1 = s0; }
      const re = s1 - s2 * cw, im = s2 * sw;
      return Math.sqrt(re * re + im * im) / x.length;
    };
    // FREQUÊNCIA DE COMBUSTÃO DOMINANTE (varredura 60-700 Hz). V8 4T = 4 explosões/volta,
    // então giro = f*15. É a medida de "o motor passou ou não do limite".
    let melhorF = 0, melhorM = 0;
    for (let f = 60; f <= 700; f += 2) { const m = gtz(f); if (m > melhorM) { melhorM = m; melhorF = f; } }
    const fNoLimite = (spec.ficha - 90) / 15, fNoAlvo = alvo / 15;
    saida.push({ alvo: alvo,
                 rms: +Math.sqrt(sq / x.length).toFixed(4), pico: +pk.toFixed(4),
                 envCV: +(sd / (mu || 1e-9)).toFixed(3),
                 quedasPorSeg: +(quedas / (env.length * 0.01)).toFixed(1),
                 fDom: Math.round(melhorF), rpmEstimado: Math.round(melhorF * 15),
                 gtzLimite: +gtz(fNoLimite).toFixed(5), gtzAlvo: +gtz(fNoAlvo).toFixed(5),
                 fLimite: Math.round(fNoLimite), fAlvo: Math.round(fNoAlvo) });
    // emenda entre blocos deste alvo
    let maxBorda = 0;
    for (let i = BLOCK; i + 1 < x.length; i += BLOCK) { const d = Math.abs(x[i] - x[i - 1]); if (d > maxBorda) maxBorda = d; }
    saida[saida.length - 1].maxBorda = +maxBorda.toFixed(4);
  }
  // dBFS por camada: worklet com o dínamo segurando em ficha-800
  const linha = [];
  const alvoCarga = spec.ficha - 800;
  for (let t = 0; t <= 2000; t += 10) linha.push({ t: t, rpm: alvoCarga, slip: 0.02, pat: 0, fase: 'corrida' });
  const blocos = await pcmDaLargada(c, mod, linha);
  const camadas = {};
  for (const [nome, vol] of [['mix', { motor: 1, pneu: 1, torcida: 1, ambiente: 1 }],
                             ['motor', { motor: 1, pneu: 0, torcida: 0, ambiente: 0 }]]) {
    const oc = new OfflineAudioContext(2, 48000 * 2, 48000);
    await oc.audioWorklet.addModule('som-worklet.js?v=' + Date.now());
    const node = new AudioWorkletNode(oc, 'som-player', {
      numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2],
      processorOptions: { blocos: blocos, modo: 'caixa',
        perfil: { cil: info.cil, redline: spec.ficha, grave: 0, medio: 0, presenca: 0, ataque: 1 },
        linha: linha, estado: { rpm: alvoCarga, fase: 'corrida' }, vol: vol }
    });
    node.connect(oc.destination);
    const buf = await oc.startRendering();
    const y = buf.getChannelData(0);
    let q = 0, p = 0;
    for (let i = 0; i < y.length; i++) { q += y[i] * y[i]; const a = Math.abs(y[i]); if (a > p) p = a; }
    camadas[nome] = { rmsDBFS: +(20 * Math.log10(Math.sqrt(q / y.length) + 1e-9)).toFixed(1),
                      pico: +p.toFixed(3) };
  }
  return { id: spec.id, armado: armado, cil: info.cil, alvos: saida, camadas: camadas };
}
"""

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--disable-dev-shm-usage', '--no-sandbox',
                                  '--autoplay-policy=no-user-gesture-required'])
    pg = nav.new_page()
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)[:200]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=90000)
    pg.wait_for_function('window.__prontoBancada === true', timeout=90000)
    t0 = time.time()
    dados = []
    for m in MOTORES:
        alvos = [1500, 3000, 5000, m['ficha'] - 800, m['ficha'] - 200, m['ficha'] + 400]
        r = pg.evaluate(JS, {'id': m['id'], 'mr': m['mr'], 'node': m['node'],
                             'ficha': m['ficha'], 'cil': m['cil'], 'alvos': alvos})
        r['nome'] = m['nome']; r['ficha'] = m['ficha']
        dados.append(r)
        print('# %s ok (%.0fs)' % (m['id'], time.time() - t0), flush=True)
    nav.close()
    if erros:
        print('# erros de pagina:', erros[:3])

json.dump(dados, open(SAIDA, 'w'), indent=1)

for d in dados:
    print('\n# %s — ficha %d rpm' % (d['nome'], d['ficha']))
    print('  limite armado no engine_sim: %s rpm (ficha-90 = %d)' % (d['armado'], d['ficha'] - 90))
    print('  %6s %8s %7s %7s %10s %10s' % ('alvo', 'rpm_medido', 'rms', 'pico', 'quedas/s', 'gap_p/limite'))
    for a in d['alvos']:
        gap = a['alvo'] - a['rpmEstimado']
        print('  %6d %10d %7.4f %7.4f %10.1f %10s' % (
            a['alvo'], a['rpmEstimado'], a['rms'], a['pico'], a['quedasPorSeg'],
            '%.0f' % gap))
    c = d['camadas']
    print('  dBFS no worklet a %d rpm: motor %.1f · mix %.1f · pico do mix %.3f' % (
        d['ficha'] - 800, c['motor']['rmsDBFS'], c['mix']['rmsDBFS'], c['mix']['pico']))

print('\n# tempo %.0fs · json %s' % (time.time() - t0, SAIDA))
