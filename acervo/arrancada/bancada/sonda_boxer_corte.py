#!/usr/bin/env python3
"""sonda_boxer_corte.py — o boxer do carro único e o corte de giro, medidos no PCM real.

Duas perguntas, medidas no mesmo motor (engine_sim, o mesmo .mr do jogo):

A) CARÁTER DO BOXER: o acervo tem 3 EJ25 (atg-video-1/06_subaru_ej25.mr, atg-video-2/01_...eh.mr,
   02_...uh.mr). "eh" = equal-length header, "uh" = unequal-length (é o do 22B STi, o ronco de
   Subaru). Medir em 3.200 rpm (pico de torque do 22B) e 6.000: RMS, energia nas ordens
   0,5/1/2/3/4 do motor (ordem 1 = rpm/30 num 4 cil) e assimetria — escolher por número.

B) CORTE: o som recebe `cfg.redline` e arma o rev limit em redline-90 (motor_worker.js:48).
   Renderizar no dínamo ACIMA do limite e medir o tremor do envelope (ignição cortando) contra
   um giro abaixo do limite. Prova que a cadeia honra o número que a ficha entrega.

Uso: python3 bancada/sonda_boxer_corte.py
Saída: bancada/boxer_corte.json + tabela no stdout.
"""
import json, time
from playwright.sync_api import sync_playwright

URL = 'https://bancada.listerfy.com.br/_arrancada/_bancada_som.html?nc=%d' % int(time.time())
SAIDA = '/root/arrancada/bancada/boxer_corte.json'

JS = r"""
async (specs) => {
  const mod = await createEngineSim({ locateFile: f => '/' + f });
  function goertzel(x, f, sr) {
    const w = 2 * Math.PI * f / sr, cw = Math.cos(w), sw = Math.sin(w);
    let s0 = 0, s1 = 0, s2 = 0;
    for (let i = 0; i < x.length; i++) { s0 = x[i] + 2 * cw * s1 - s2; s2 = s1; s1 = s0; }
    const re = s1 - s2 * cw, im = s2 * sw;
    return Math.sqrt(re * re + im * im) / x.length;
  }
  const out = [];
  for (const s of specs) {
    const c = { id: s.id, mr: s.mr, node: 'subaru_ej25', redline: s.lim };
    const m = await pcmDoMotor(c, mod, s.rpm, 1.4);        // 90 blocos de aquecimento + 1,4 s
    const x = [];
    for (const b of m.blocos) for (let i = 0; i < b.length; i++) x.push(b[i]);
    const sr = 48000, jan = 1.0 * sr;
    const y = x.slice(x.length - jan);                     // último 1 s (motor assentado)
    let sq = 0, pk = 0;
    for (const v of y) { sq += v * v; if (Math.abs(v) > pk) pk = Math.abs(v); }
    const rms = Math.sqrt(sq / y.length);
    const f1 = s.rpm / 30;                                 // ordem 1 de um 4 cilindros 4T
    const ord = {};
    for (const o of [0.5, 1, 2, 3, 4, 6]) ord['o' + o] = +goertzel(y, f1 * o, sr).toFixed(6);
    // tremor do envelope em janelas de 20 ms (corte de ignição aparece aqui)
    const W = 960, env = [];
    for (let i = 0; i + W <= y.length; i += W) {
      let q = 0; for (let j = i; j < i + W; j++) q += y[j] * y[j];
      env.push(Math.sqrt(q / W));
    }
    const mu = env.reduce((a, b) => a + b, 0) / env.length;
    const sd = Math.sqrt(env.reduce((a, b) => a + (b - mu) * (b - mu), 0) / env.length);
    out.push({ id: s.id, mr: s.mr, lim: s.lim, rpm: s.rpm, cil: m.cil,
               rms: +rms.toFixed(4), pico: +pk.toFixed(4),
               envMedia: +mu.toFixed(4), envCV: +(sd / (mu || 1e-9)).toFixed(3),
               ord: ord, f1: +f1.toFixed(1) });
  }
  return out;
}
"""

specs = []
for mr in ('engines/atg-video-1/06_subaru_ej25.mr',
           'engines/atg-video-2/01_subaru_ej25_eh.mr',
           'engines/atg-video-2/02_subaru_ej25_uh.mr'):
    apelido = mr.split('/')[-1].replace('.mr', '')
    for rpm in (3200, 6000):
        specs.append({'id': apelido, 'mr': mr, 'rpm': rpm, 'lim': 7000})
# corte: mesmo motor, limite 7.000, dínamo abaixo e acima do limite
for rpm, lim in ((6500, 7000), (6900, 7000), (7100, 7000), (7500, 7000), (6500, 6500)):
    specs.append({'id': 'corte_%d_lim%d' % (rpm, lim), 'mr': 'engines/atg-video-2/02_subaru_ej25_uh.mr',
                  'rpm': rpm, 'lim': lim})

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--disable-dev-shm-usage', '--no-sandbox',
                                  '--autoplay-policy=no-user-gesture-required'])
    pg = nav.new_page()
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)[:200]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=90000)
    pg.wait_for_function('window.__prontoBancada === true', timeout=90000)
    t0 = time.time()
    dados = pg.evaluate(JS, specs)
    nav.close()
    if erros:
        print('# erros de página:', erros[:3])

json.dump(dados, open(SAIDA, 'w'), indent=1)

print('# A) CARÁTER DO BOXER (ordem 1 = %.1f Hz a 3.200 rpm)' % (3200 / 30))
print('%-22s %6s %7s %7s %7s %7s %7s %7s' % ('variante', 'rpm', 'rms', '0,5x', '1x', '2x', '3x', '4x'))
for d in dados:
    if d['id'].startswith('corte_'):
        continue
    o = d['ord']
    print('%-22s %6d %7.4f %7.4f %7.4f %7.4f %7.4f %7.4f' % (
        d['id'], d['rpm'], d['rms'], o['o0.5'], o['o1'], o['o2'], o['o3'], o['o4']))

print('\n# B) CORTE (motor uh, limite armado em redline-90)')
print('%-22s %6s %6s %7s %7s %7s' % ('cenário', 'rpm', 'lim', 'rms', 'envMedia', 'envCV'))
for d in dados:
    if not d['id'].startswith('corte_'):
        continue
    print('%-22s %6d %6d %7.4f %8.4f %7.3f' % (d['id'], d['rpm'], d['lim'], d['rms'], d['envMedia'], d['envCV']))

print('\n# tempo %.1fs · json %s' % (time.time() - t0, SAIDA))
