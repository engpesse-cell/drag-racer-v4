#!/usr/bin/env python3
"""sonda_estalo_10min.py — 10 minutos de jogo pela cadeia de som, procurando ESTALO.

O defeito procurado: salto na EMENDA do bloco de 1024 amostras (21,3 ms) do worklet, e bloco
perdido (o worklet segura a última amostra e isso vira degrau). Métrica já usada no projeto:
delta na borda ÷ delta interno p99,9 ≤ 1,5×.

Como: 10 trechos de 60 s (10 min no total). Cada trecho tem a sua linha de jogo (largadas,
trocas, lenta, alívio), o PCM de combustão do motor do carro único é gerado seguindo essa
linha pelo engine_sim e o som-worklet.js de produção renderiza offline. Mede por trecho e
agrega nos 10 min. Volume: mix cheio (o mesmo de corrida).

Uso: python3 bancada/sonda_estalo_10min.py [trechos] [segundos]
Saída: bancada/estalo_10min.json + tabela no stdout.
"""
import json, sys, time
import numpy as np
from playwright.sync_api import sync_playwright

URL = 'https://bancada.listerfy.com.br/_arrancada/_bancada_som.html?nc=%d' % int(time.time())
SAIDA = '/root/arrancada/bancada/estalo_10min.json'
SR = 48000
N = int(sys.argv[1]) if len(sys.argv) > 1 else 10
SEG = int(sys.argv[2]) if len(sys.argv) > 2 else 60
MR = 'engines/atg-video-2/01_subaru_ej25_eh.mr'
NODE = 'subaru_ej25'
LIM = 6500

JS = r"""
async (spec) => {
  const mod = await modulo();
  const c = { id: spec.id, mr: spec.mr, node: spec.node, redline: spec.redline, linha: spec.linha };
  const info = await carregaMr(c, mod);
  const blocos = await pcmDaLargada(c, mod, spec.linha);
  const seg = spec.linha[spec.linha.length - 1].t / 1000;
  const oc = new OfflineAudioContext(2, Math.round(48000 * seg), 48000);
  await oc.audioWorklet.addModule('som-worklet.js?v=' + Date.now());
  const node = new AudioWorkletNode(oc, 'som-player', {
    numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2],
    processorOptions: { blocos: blocos, modo: 'caixa',
      perfil: { cil: info.cil, redline: c.redline, grave: 0, medio: 0, presenca: 0, ataque: 1 },
      linha: spec.linha, estado: { rpm: spec.linha[0].rpm, fase: 'corrida' },
      vol: { motor: 1, pneu: 1, torcida: 1, ambiente: 1 } }
  });
  const stats = [];
  node.port.onmessage = (e) => { if (e.data && e.data.type === 'stats') stats.push(e.data); };
  node.connect(oc.destination);
  const buf = await oc.startRendering();
  const x = buf.getChannelData(0);
  let pk = 0, nan = 0, nulos = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    if (!isFinite(v)) nan++;
    if (v === 0) nulos++;
    const a = v < 0 ? -v : v; if (a > pk) pk = a;
  }
  return { n: x.length, pico: +pk.toFixed(4), nan: nan, nulos: nulos, cil: info.cil,
           blocos: blocos.length, stats: stats.length ? stats[stats.length - 1] : null,
           // só os candidatos a estalo saem daqui: as bordas e o p99,9 interno são calculados
           // no Python com os primeiros/last amostras serializadas (média e máximo dos deltas)
           deltas: (function () {
             let maxBorda = 0, somaBorda = 0, nb = 0, maxInt = 0;
             const ints = [];
             for (let i = 1024; i + 1024 <= x.length; i += 1024) {
               const d = Math.abs(x[i] - x[i - 1]);
               if (d > maxBorda) maxBorda = d;
               somaBorda += d; nb++;
               ints.push(d);
             }
             // p99,9 do delta interno: amostragem de 1 em cada 7 fora das bordas
             const amostras = [];
             for (let i = 1; i < x.length; i += 7) { if (i % 1024 === 0) continue; const d = Math.abs(x[i] - x[i - 1]); if (d > maxInt) maxInt = d; amostras.push(d); }
             amostras.sort((a, b) => a - b);
             const p999 = amostras[Math.floor(amostras.length * 0.999)] || 0;
             return { nBordas: nb, maxBorda: +maxBorda.toFixed(4), mediaBorda: +(somaBorda / Math.max(1, nb)).toFixed(5),
                      internoP999: +p999.toFixed(4), internoMax: +maxInt.toFixed(4) };
           })() };
}
"""


def linha_de(idx):
    """Uma linha de jogo diferente por trecho: largada, trocas, lenta, alívio, retomada."""
    L = []
    t = 0
    base = [900, 1500, 2600, 3400, 4200, 5000, 5800]
    while t < SEG * 1000:
        etapa = (t // 4000 + idx) % 6
        if etapa == 0:                       # lenta
            rpm, slip, pat = 900 + 60 * ((t // 200) % 3), 0.01, 0
        elif etapa == 1:                     # largada (canto)
            sub = (t % 4000) / 4000
            rpm, slip, pat = int(1500 + 4200 * sub), 0.097, 1 if sub < 0.5 else 0
        elif etapa == 2:                     # 1ª marcha
            rpm, slip, pat = 5200 + (t % 900), 0.09, 0
        elif etapa == 3:                     # troca
            rpm, slip, pat = 3900 + (t % 700), 0.05, 0
        elif etapa == 4:                     # 3ª
            rpm, slip, pat = 4600 + (t % 800), 0.03, 0
        else:                                # alívio/lenta
            rpm, slip, pat = 1100 + (t % 400), 0.005, 0
        L.append({'t': t, 'rpm': min(LIM - 100, rpm), 'slip': slip, 'pat': pat, 'fase': 'corrida'})
        t += 10
    return L


with sync_playwright() as p:
    nav = p.chromium.launch(args=['--disable-dev-shm-usage', '--no-sandbox',
                                  '--autoplay-policy=no-user-gesture-required'])
    pg = nav.new_page()
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)[:200]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=90000)
    pg.wait_for_function('window.__prontoBancada === true', timeout=90000)
    t0 = time.time()
    trechos = []
    for i in range(N):
        r = pg.evaluate(JS, {'id': 'trecho%d' % i, 'mr': MR, 'node': NODE,
                             'redline': LIM, 'linha': linha_de(i)})
        r['indice'] = i
        trechos.append(r)
        sem = '-'
        d = r['deltas']
        if d['internoP999'] > 0:
            razao = d['maxBorda'] / d['internoP999']
            sem = 'ok %.2fx' % razao if razao <= 1.5 else 'ESTOURO %.2fx' % razao
        print('# trecho %d/%d  %ds · pico %.3f · borda máx %.4f × interno p99,9 %.4f → %s  (%.0fs)' % (
            i + 1, N, SEG, r['pico'], d['maxBorda'], d['internoP999'], sem, time.time() - t0), flush=True)
    nav.close()
    if erros:
        print('# erros de pagina:', erros[:3])

json.dump(trechos, open(SAIDA, 'w'), indent=1)

tot_bordas = sum(r['deltas']['nBordas'] for r in trechos)
tot_s = N * SEG
pior = max(trechos, key=lambda r: (r['deltas']['maxBorda'] / (r['deltas']['internoP999'] or 1e-9)))
cliques = sum(1 for r in trechos if r['deltas']['maxBorda'] > 1.5 * r['deltas']['internoP999'])
perdidos = sum((r['stats'] or {}).get('perdidos', 0) for r in trechos)
custo = [((r['stats'] or {}).get('custoMs') or 0) for r in trechos]

print('\n# 10 MINUTOS DE SOM — ESTALO')
print('  trechos: %d × %d s = %.1f min de áudio · emendas medidas: %d' % (N, SEG, tot_s / 60, tot_bordas))
print('  trechos com estouro de borda (>1,5× o interno): %d de %d' % (cliques, N))
print('  pior trecho: %d · borda %.4f × interno p99,9 %.4f = %.2fx' % (
    pior['indice'], pior['deltas']['maxBorda'], pior['deltas']['internoP999'],
    pior['deltas']['maxBorda'] / (pior['deltas']['internoP999'] or 1e-9)))
print('  blocos perdidos (worklet segurando amostra): %d' % perdidos)
print('  pico do mix em %.3f de fundo de escala (teto 0,70)' % max(r['pico'] for r in trechos))
print('  NaN/Inf no sinal: %d · CPU média do worklet %.3f ms/bloco' % (
    sum(r['nan'] for r in trechos), float(np.mean(custo))))
print('\n# tempo %.0fs · json %s' % (time.time() - t0, SAIDA))
