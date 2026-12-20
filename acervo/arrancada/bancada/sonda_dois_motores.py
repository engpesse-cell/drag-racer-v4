#!/usr/bin/env python3
"""sonda_dois_motores.py — Ferrari 458 (F136 V8) e Corvette (LS V8) no MESMO caminho do jogo.

Cada motor é carregado do .mr real, alimenta o mesmo som-worklet.js do jogo e é renderizado
offline. Mede, com número:

  * dBFS por camada (motor / pneu / torcida / mix) na subida de giro;
  * ASSINATURA espectral do motor (energia por banda + centroide) — é o número que prova
    que trocar de carro troca o som, não o palpite de "parece diferente";
  * CORTE no giro da ficha: o dínamo empurra o giro ACIMA do limite armado (corte-90, como
    motor_worker.js:48) e o tremor do envelope (CV em janelas de 20 ms) acusa a ignição
    cortando — comparado ao mesmo motor abaixo do limite;
  * EMENDA/clique: delta na borda do bloco 1024 contra o delta interno p99,9.

Uso: python3 bancada/sonda_dois_motores.py
Saída: bancada/dois_motores.json + tabela no stdout.
"""
import base64, json, time
import numpy as np
from playwright.sync_api import sync_playwright

URL = 'https://bancada.listerfy.com.br/_arrancada/_bancada_som.html?nc=%d' % int(time.time())
SAIDA = '/root/arrancada/bancada/dois_motores.json'
SR = 48000

MOTORES = [
    {'id': 'ferrari_458', 'nome': 'Ferrari 458 (F136 V8)', 'mr': 'engines/ferrari/f136_v8.mr',
     'node': 'f136_v8', 'redline': 9000},
    {'id': 'corvette_ls', 'nome': 'Corvette Z06 (LS V8)', 'mr': 'engines/atg-video-2/07_gm_ls.mr',
     'node': 'ls_v8', 'redline': 7000},
]


def linha_de(idm, lim, seg_ms=3000):
    """Lenta -> subida em marcha -> passa do corte e segura. 10 ms por amostra."""
    L = []
    for t in range(0, seg_ms + 10, 10):
        if t < 300:
            rpm = 900
        elif t < 600:
            rpm = 900 + (lim * 0.55 - 900) * (t - 300) / 300
        elif t < 2400:
            rpm = lim * 0.55 + (lim + 300 - lim * 0.55) * (t - 600) / 1800
        else:
            rpm = lim + 300
        L.append({'t': t, 'rpm': int(rpm), 'slip': 0.10 if t < 1500 else 0.05,
                  'pat': 1 if 600 <= t < 900 else 0, 'fase': 'corrida'})
    return L


def dbfs(x):
    return 20 * np.log10(np.sqrt(np.mean(x * x) + 1e-18) + 1e-9)


def banda(x, lo, hi):
    w = x * np.hanning(len(x))
    sp = np.abs(np.fft.rfft(w)) ** 2
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return float(np.sum(sp[(f >= lo) & (f < hi)]))


def centroide(x):
    sp = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return float(np.sum(f * sp) / (np.sum(sp) + 1e-18))


with sync_playwright() as p:
    nav = p.chromium.launch(args=['--disable-dev-shm-usage', '--no-sandbox'])
    pg = nav.new_page()
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)[:200]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=90000)
    pg.wait_for_function('window.__prontoBancada === true', timeout=90000)
    t0 = time.time()

    specs, owners = [], []
    for m in MOTORES:
        L = linha_de(m['id'], m['redline'])
        for ref in (False,):
            specs.append({'id': m['id'], 'nome': m['nome'], 'mr': m['mr'], 'node': m['node'],
                          'redline': m['redline'], 'linha': L, 'ref': ref})
            owners.append(m)
    dados = pg.evaluate('(s) => window.__largada(s)', specs)
    nav.close()
    if erros:
        print('# erros de pagina:', erros[:3])

json.dump(dados, open(SAIDA, 'w'), indent=1)

print('# DOIS MOTORES NO MESMO CAMINHO (carregaMr -> pcmDaLargada -> som-worklet -> mix)')
print('%-16s %5s %8s %8s %8s %8s %8s' % ('motor', 'cil', 'motor', 'pneu', 'torcida', 'mix', 'picoMix'))
linhas = []
for r, m in zip(dados, owners):
    if 'erro' in r:
        print('# ERRO %s: %s' % (r['id'], r['erro']))
        continue
    cam = {k: np.frombuffer(base64.b64decode(r[k]['pcm16']), dtype='<i2').astype(float) / 32767
           for k in ('mix', 'soMotor', 'soPneu', 'soVoz')}
    lim = m['redline']
    L = m['linha'] if 'linha' in m else None
    n = len(cam['mix'])
    ms = lambda ms_: int(ms_ * SR / 1000)                      # noqa: E731
    # janela da subida (600-2000 ms) = motor cheio, antes do corte
    a, b = ms(600), min(ms(2000), n)
    d = {'id': r['id'], 'cil': r.get('cil'), 'redline': lim,
         'motor': round(dbfs(cam['soMotor'][a:b]), 1),
         'pneu': round(dbfs(cam['soPneu'][a:b]), 1),
         'torcida': round(dbfs(cam['soVoz'][a:b]), 1),
         'mix': round(dbfs(cam['mix'][a:b]), 1),
         'picoMix': round(float(np.max(np.abs(cam['mix']))), 3)}
    # assinatura espectral do motor no mesmo trecho
    seg = cam['soMotor'][a:b]
    b1, b2, b3 = banda(seg, 300, 800), banda(seg, 800, 2600), banda(seg, 2600, 6000)
    tot = b1 + b2 + b3 + 1e-18
    d['assinatura'] = {'baixo_pct': round(100 * b1 / tot, 1), 'medio_pct': round(100 * b2 / tot, 1),
                       'alto_pct': round(100 * b3 / tot, 1), 'centroide_hz': int(centroide(seg))}
    # corte: tremor do envelope em 20 ms no trecho acima do limite vs abaixo
    def cv(x0, x1):
        w, env = int(0.02 * SR), []
        for i in range(x0, x1 - w, w):
            env.append(np.sqrt(np.mean(cam['soMotor'][i:i + w] ** 2)))
        env = np.array(env)
        return float(np.std(env) / (np.mean(env) + 1e-12))
    d['cv_abaixo'] = round(cv(ms(600), ms(2000)), 3)
    d['cv_acima'] = round(cv(ms(2450), min(ms(2950), n)), 3)
    # clique na borda do bloco 1024
    x = cam['mix']
    interno = np.abs(np.diff(x))[np.arange(len(x) - 1) % 1024 != 1023]
    borda = np.abs(x[1023::1024] - x[1024::1024]) if len(x) > 1024 else np.array([0.0])
    d['clique'] = {'interno_p999': round(float(np.percentile(interno, 99.9)), 3),
                   'borda_max': round(float(np.max(borda)), 3)}
    d['clique']['ok'] = d['clique']['borda_max'] <= 1.5 * d['clique']['interno_p999']
    linhas.append(d)
    print('%-16s %5s %8.1f %8.1f %8.1f %8.1f %8.3f' % (
        d['id'], d['cil'], d['motor'], d['pneu'], d['torcida'], d['mix'], d['picoMix']))

print('\n# ASSINATURA (energia por banda do próprio motor) — troca de carro troca o som')
for d in linhas:
    s = d['assinatura']
    print('  %-16s baixo %4.1f%% · médio %4.1f%% · alto %4.1f%% · centroide %5d Hz' % (
        d['id'], s['baixo_pct'], s['medio_pct'], s['alto_pct'], s['centroide_hz']))

print('\n# CORTE (dínamo acima do limite armado em corte-90, como motor_worker.js:48)')
for d in linhas:
    print('  %-16s ficha %5d rpm · tremor do envelope abaixo %.3f → acima do corte %.3f (%s)' % (
        d['id'], d['redline'], d['cv_abaixo'], d['cv_acima'],
        'CORTA' if d['cv_acima'] > d['cv_abaixo'] * 1.5 else 'nao corta?'))

print('\n# EMENDA (borda do bloco 1024 × interno p99,9)')
for d in linhas:
    c = d['clique']
    print('  %-16s interno %.3f · borda %.3f → %s' % (
        d['id'], c['interno_p999'], c['borda_max'], 'sem clique' if c['ok'] else 'BORDA ALTA'))

print('\n# tempo %.1fs · json %s' % (time.time() - t0, SAIDA))
