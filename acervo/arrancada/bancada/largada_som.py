#!/usr/bin/env python3
"""largada_som.py — a largada medida ponta a ponta: física -> PCM do engine_sim -> worklet.

O que este script prova, com número:
  * o GIRO em que o canto do pneu acende (rpm da timeline da física);
  * a DURAÇÃO do canto em ms (janelas de 10,7 ms acima do limiar audível);
  * o PICO do canto no mix em dBFS e o nível da VOZ (torcida) no mesmo instante.

Dois cenários por carro:
  real  — inputs do jogo (árvore com embreagem aberta, 'auto' no verde), slip da física;
  ref   — MESMA rampa de giro, slip de referência (0,45 por 480 ms) para medir a cadeia
          quando a física patinar. É bancada, não é o jogo: o rótulo vai na saída.

Uso: python3 bancada/largada_som.py [civic,vr6,...]
"""
import base64, json, os, sys, time
import numpy as np
from playwright.sync_api import sync_playwright

URL = 'https://bancada.listerfy.com.br/_arrancada/_bancada_som.html?nc=%d' % int(time.time())
SAIDA = '/root/arrancada/bancada/largada_som.json'
WAVDIR = '/root/arrancada/bancada/prova_audio'
SR = 48000
ids = [a for a in sys.argv[1:] if not a.startswith('--')] or ['civic', 'vr6']
eng = {e['id']: e for e in json.load(open('/root/arrancada/engines.json'))}
carros = {c['id']: c for c in json.load(open('/root/arrancada/carros.json'))['carros']}

def spec_de(id_, ref=False):
    t = json.load(open('/root/arrancada/bancada/largada_traco_%s.json' % id_))
    c = carros[id_]
    linha = [{'t': a['t'], 'rpm': a['rpm'], 'slip': a['slip'], 'pat': a['pat'], 'fase': 'verde'} for a in t['linha']]
    if ref:
        # referência de bancada: 0 -> 0,45 em 40 ms, segura 480 ms, volta a 0,05 em 260 ms
        for a in linha:
            ms = a['t']
            if ms < 40: s = 0.45 * ms / 40
            elif ms < 520: s = 0.45
            elif ms < 780: s = 0.45 + (0.05 - 0.45) * (ms - 520) / 260
            else: s = 0.05
            a['slip'] = round(s, 3); a['pat'] = 1 if s >= 0.17 else 0
    return {'id': id_, 'nome': c['nome'], 'mr': eng[c['motor']]['mr'], 'node': eng[c['motor']]['node'],
            'redline': c['corte'], 'linha': linha, 'ref': ref, 'motivo': t['patinagem']}

N, HOP = 1024, 512

def janelas(x):
    n = (len(x) - N) // HOP + 1
    for i in range(n):
        yield i * HOP, x[i * HOP:i * HOP + N]

def dbfs(x):
    return 20 * np.log10(np.sqrt(np.mean(x * x) + 1e-18) + 1e-9)

def banda(x, lo, hi):
    w = x * np.hanning(len(x))
    sp = np.abs(np.fft.rfft(w))
    f = np.fft.rfftfreq(len(x), 1 / SR)
    m = (f >= lo) & (f < hi)
    return float(np.sqrt(np.sum(sp[m] ** 2)))

def mede(pcm, ref=True):
    x = pcm - (np.mean(pcm) if ref else 0.0)
    d = np.array([dbfs(w) for _, w in janelas(x)])
    return d

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required',
                                  '--disable-dev-shm-usage', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 900, 'height': 600})
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)[:300]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=90000)
    pg.wait_for_function('window.__prontoBancada === true', timeout=90000)
    specs = []
    for i in ids:
        specs.append(spec_de(i, False))
        specs.append(spec_de(i, True))
    print('# largada: %d cenários (%s)' % (len(specs), ', '.join(ids)), flush=True)
    t0 = time.time()
    dados = pg.evaluate('(s) => window.__largada(s)', specs)
    nav.close()
    if erros:
        print('# erros de página:', erros[:3], file=sys.stderr)

json.dump(dados, open(SAIDA, 'w'), indent=1)
os.makedirs(WAVDIR, exist_ok=True)

print('\n# EMENDA DO PCM DE COMBUSTÃO (clique entre blocos de 21,3 ms)')
for r in dados:
    e = r.get('emenda') or {}
    print('%-8s %-8s maior salto %.3f · blocos com salto >0,25: %s' % (
        r['id'], 'ref' if r['ref'] else 'real', e.get('maiorSalto', 0), e.get('blocosComSalto', '?')))

linhas = []
for ir, r in enumerate(dados):
    sp = specs[ir]
    r['linha'] = sp['linha']
    if 'erro' in r:
        print('# ERRO %s: %s' % (r['id'], r['erro'])); continue
    cam = {k: np.frombuffer(base64.b64decode(r[k]['pcm16']), dtype='<i2').astype(np.float64) / 32767.0
           for k in ('mix', 'semPneu', 'soPneu', 'soVoz', 'soMotor')}
    for k, v in cam.items():
        import wave
        wf = wave.open(os.path.join(WAVDIR, 'largada_%s_%s_%s.wav' % (r['id'], 'ref' if r['ref'] else 'real', k)), 'wb')
        wf.setnchannels(1); wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes((v * 32767).astype('<i2').tobytes())
        wf.close()
    # clique de emenda: delta na fronteira do bloco (1024) contra o delta típico DENTRO do bloco
    xx = cam['mix']
    interno = np.abs(np.diff(xx)); 
    interno = interno[np.arange(len(interno)) % 1024 != 1023]
    borda = np.abs(xx[1023::1024] - xx[1024::1024]) if len(xx) > 1024 else np.array([0.0])
    emenda = {'interno_p99': round(float(np.percentile(interno, 99.9)), 3),
              'borda_max': round(float(np.max(borda)), 3),
              'borda_p99': round(float(np.percentile(borda, 99)), 3)}
    dp = mede(cam['soPneu']); dm = mede(cam['mix']); ds = mede(cam['semPneu'])
    dv = mede(cam['soVoz']); dmo = mede(cam['soMotor'])
    pico = float(np.max(dp))
    # limiar audível: 25 dB abaixo do pico do próprio canto; e piso absoluto -60 dBFS
    thr = max(pico - 25.0, -60.0)
    acima = np.where(dp >= thr)[0]
    if pico < -60 or len(acima) == 0:
        onset_ms = dur_ms = 0; pico = -120.0; idx = int(np.argmax(dm))
    else:
        onset_ms = acima[0] * HOP * 1000 / SR
        dur_ms = (acima[-1] - acima[0] + 1) * HOP * 1000 / SR
        idx = int(np.argmax(dp))
    rpm = r['linha'][0]['rpm']
    for a in r['linha']:
        if a['t'] <= onset_ms + 1: rpm = a['rpm']
    # instante do pico: níveis de cada camada ali
    nivel = {'picoCanto': round(pico, 1), 'motor': round(float(dm[idx]), 1),
             'voz': round(float(dv[idx]), 1), 'mix': round(float(dm[idx]), 1),
             'semPneu': round(float(ds[idx]), 1)}
    bMix = banda(cam['mix'][idx * HOP:idx * HOP + N], 900, 2600)
    bSem = banda(cam['semPneu'][idx * HOP:idx * HOP + N], 900, 2600)
    bVoz = banda(cam['soVoz'][idx * HOP:idx * HOP + N], 400, 2200)
    nivel['bandaCantoNoMix'] = round(20 * np.log10((bMix + 1e-9) / (bSem + 1e-9)), 1)
    nivel['bandaCanto'] = round(20 * np.log10(bMix + 1e-9), 1)
    nivel['bandaVoz'] = round(20 * np.log10(bVoz + 1e-9), 1)
    linhas.append({'id': r['id'], 'cenario': 'ref' if r['ref'] else 'real', 'cil': r.get('cil'), 'rpm': rpm,
                   'onset_ms': round(onset_ms, 1), 'dur_ms': round(dur_ms), 'slip_max': max(a['slip'] for a in r['linha']),
                   'pat_ms_ref': sum(1 for a in r['linha'] if a['pat']) * 10, 'emenda': emenda, **nivel})

print('\n# EMENDA DO PCM DE COMBUSTÃO (delta na borda do bloco × delta típico interno)')
for l in linhas:
    e = l['emenda']
    ok = 'sem clique' if e['borda_max'] <= e['interno_p99'] * 1.5 else 'BORDA ALTA'
    print('%-8s %-8s interno p99,9 %.3f · borda máx %.3f (p99 %.3f) → %s' % (
        l['id'], l['cenario'], e['interno_p99'], e['borda_max'], e['borda_p99'], ok))

print('\n# CANTO DO PNEU NA LARGADA')
print('%-8s %-5s %6s %8s %8s %8s %8s %8s %8s %8s' % (
    'carro', 'cen', 'rpm', 'entrada_ms', 'dur_ms', 'pico_dBFS', 'motor', 'voz', 'canto-mix', 'banda_voz'))
for l in linhas:
    print('%-8s %-5s %6d %8.0f %8d %8.1f %8.1f %8.1f %8.1f %8.1f' % (
        l['id'], l['cenario'], l['rpm'], l['onset_ms'], l['dur_ms'], l['picoCanto'], l['motor'],
        l['voz'], l['bandaCantoNoMix'], l['bandaVoz']))

print('\n# LEITURA')
for l in linhas:
    if l['cenario'] == 'real':
        if l['dur_ms'] == 0:
            print('%-8s real: canto %d ms. A física não sustenta patinagem (slip máx %.3f contra limiar 0,17).'
                  % (l['id'], l['dur_ms'], l['slip_max']))
        else:
            print('%-8s real: canto %d ms a %d rpm, pico %.1f dBFS (motor %.1f, voz %.1f).'
                  % (l['id'], l['dur_ms'], l['rpm'], l['picoCanto'], l['motor'], l['voz']))
    else:
        print('%-8s ref : canto %d ms a %d rpm, pico %.1f dBFS · motor %.1f dBFS · voz %.1f dBFS · canto %+0.1f dB sobre o sem-pneu na faixa 900-2600 Hz.'
              % (l['id'], l['dur_ms'], l['rpm'], l['picoCanto'], l['motor'], l['voz'], l['bandaCantoNoMix']))

print('\n# tempo %.1fs · json %s · wavs em %s' % (time.time() - t0, SAIDA, WAVDIR))
