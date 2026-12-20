#!/usr/bin/env python3
"""analisa_largada.py — mede as camadas de som da largada a partir do JSON da bancada.

Entrada: bancada/largada_som.json (PCM16 b64 por camada, por cenário).
Saída: mix medido por camada + emenda (clique entre blocos) NA SAÍDA do worklet.

Camadas medidas (todas vêm do mesmo render do worklet som-player):
  soMotor — PCM do engine_sim (combustão) + escapamento/admissão filtrados
  soPneu  — canto de pneu (borracha)
  soVoz   — torcida
  mix     — tudo junto
  semPneu — tudo menos o pneu (referência para medir o canto no mix)
"""
import base64, json, sys
import numpy as np

SR, N, HOP, BLOCK = 48000, 1024, 512, 1024
J = sys.argv[1] if len(sys.argv) > 1 else '/root/arrancada/bancada/largada_som.json'
ROT = sys.argv[2] if len(sys.argv) > 2 else 'saida'

d = json.load(open(J))
eng = {e['id']: e for e in json.load(open('/root/arrancada/engines.json'))}
carros = {c['id']: c for c in json.load(open('/root/arrancada/carros.json'))['carros']}


def linha_de(id_, ref=False):
    t = json.load(open('/root/arrancada/bancada/largada_traco_%s.json' % id_))
    L = [{'t': a['t'], 'rpm': a['rpm'], 'slip': a['slip'], 'pat': a['pat']} for a in t['linha']]
    if ref:
        for a in L:
            ms = a['t']
            if ms < 40: s = 0.45 * ms / 40
            elif ms < 520: s = 0.45
            elif ms < 780: s = 0.45 + (0.05 - 0.45) * (ms - 520) / 260
            else: s = 0.05
            a['slip'] = round(s, 3); a['pat'] = 1 if s >= 0.17 else 0
    return L


def dbfs(x):
    return 20 * np.log10(np.sqrt(np.mean(x * x) + 1e-18) + 1e-9)


def janelas(x):
    n = (len(x) - N) // HOP + 1
    for i in range(n):
        yield i * HOP, x[i * HOP:i * HOP + N]


def envel(x):
    return np.array([dbfs(w) for _, w in janelas(x)])


def banda(x, lo, hi):
    w = x * np.hanning(len(x))
    sp = np.abs(np.fft.rfft(w))
    f = np.fft.rfftfreq(len(x), 1 / SR)
    m = (f >= lo) & (f < hi)
    return float(np.sqrt(np.sum(sp[m] ** 2)))


def emenda(x):
    """clique na fronteira de bloco do worklet: delta na borda × delta típico interno."""
    dif = np.abs(np.diff(x))
    interno = dif[np.arange(len(dif)) % BLOCK != BLOCK - 1]
    borda = np.abs(x[BLOCK - 1::BLOCK][:len(x[BLOCK::BLOCK])] - x[BLOCK::BLOCK])
    if len(borda) == 0:
        return {'interno_p999': 0, 'borda_max': 0, 'borda_p99': 0, 'razao': 1, 'cliques': 0}
    p999 = float(np.percentile(interno, 99.9))
    bm = float(np.max(borda))
    return {'interno_p999': round(p999, 3), 'borda_max': round(bm, 3),
            'borda_p99': round(float(np.percentile(borda, 99)), 3),
            'razao': round(bm / (p999 + 1e-9), 2),
            'cliques': int(np.sum(borda > max(3 * p999, 0.05)))}


linhas = []
print('# MIX MEDIDO — %s' % ROT)
print('%-7s %-5s %4s %6s %7s %7s %7s %7s %7s %8s %8s' % (
    'carro', 'cen', 'cil', 'rpm', 'motor', 'pneu', 'voz', 'mix', 'semPneu', 'canto_dB', 'emenda'))
for r in d:
    if 'erro' in r:
        print('# FALHOU %s: %s' % (r['id'], str(r['erro'])[:200])); continue
    cam = {k: np.frombuffer(base64.b64decode(r[k]['pcm16']), dtype='<i2').astype(np.float64) / 32767.0
           for k in ('mix', 'semPneu', 'soPneu', 'soVoz', 'soMotor')}
    L = linha_de(r['id'], r.get('ref'))
    ev = {k: envel(v) for k, v in cam.items()}
    piso = float(np.percentile(ev['soPneu'], 90))
    nvl = {k: round(float(np.median(ev[k])), 1) for k in ev}
    pico = float(np.max(ev['soPneu']))
    thr = max(pico - 25.0, -60.0)
    acima = np.where(ev['soPneu'] >= thr)[0]
    if pico < -60 or len(acima) == 0:
        onset = dur = 0; pico = -120.0; idx = int(np.argmax(ev['mix']))
    else:
        onset = acima[0] * HOP * 1000 / SR
        dur = (acima[-1] - acima[0] + 1) * HOP * 1000 / SR
        idx = int(np.argmax(ev['soPneu']))
    rpm = L[0]['rpm']
    for a in L:
        if a['t'] <= onset + 1: rpm = a['rpm']
    i0 = idx * HOP
    b_mix = banda(cam['mix'][i0:i0 + N], 900, 2600)
    b_sem = banda(cam['semPneu'][i0:i0 + N], 900, 2600)
    canto = 20 * np.log10((b_mix + 1e-9) / (b_sem + 1e-9))
    em = emenda(cam['mix'])
    linhas.append({'id': r['id'], 'cen': 'ref' if r.get('ref') else 'real', 'cil': r.get('cil'),
                   'rpm': rpm, 'onset_ms': round(onset, 1), 'dur_ms': round(dur),
                   'slip_max': round(max(a['slip'] for a in L), 3),
                   'niveis': {k: round(float(np.percentile(ev[k], 90)), 1) for k in ev},
                   'pico_pneu': round(pico, 1), 'canto_900_2600': round(canto, 1),
                   'emenda_mix': em, 'emenda_motor': emenda(cam['soMotor']),
                   'piso_pneu': round(piso, 1)})
    print('%-7s %-5s %4s %6d %7.1f %7.1f %7.1f %7.1f %7.1f %+8.1f %8.2f' % (
        r['id'], linhas[-1]['cen'], r.get('cil') or '?', rpm,
        linhas[-1]['niveis']['soMotor'], linhas[-1]['niveis']['soPneu'],
        linhas[-1]['niveis']['soVoz'], linhas[-1]['niveis']['mix'],
        linhas[-1]['niveis']['semPneu'], canto, em['razao']))

print('\n# CANTO DO PNEU')
for l in linhas:
    print('%-7s %-5s slip %5.3f · entra a %5.0f ms · %4d ms · pico %6.1f dBFS · %+5.1f dB sobre o mix na faixa 900-2600 Hz'
          % (l['id'], l['cen'], l['slip_max'], l['onset_ms'], l['dur_ms'], l['pico_pneu'], l['canto_900_2600']))

print('\n# EMENDA NA SAÍDA (clique entre blocos de 21,3 ms)')
for l in linhas:
    for k in ('emenda_motor', 'emenda_mix'):
        e = l[k]
        ok = 'sem clique' if e['razao'] <= 1.5 else ('BORDA ALTA no motor' if k == 'emenda_motor' else 'BORDA ALTA no mix')
        print('%-7s %-5s %-12s interno p99,9 %.3f · borda máx %.3f → razão %.2fx · cliques %d → %s'
              % (l['id'], l['cen'], k, e['interno_p999'], e['borda_max'], e['razao'], e['cliques'], ok))

json.dump(linhas, open('/root/arrancada/bancada/largada_medido_%s.json' % ROT, 'w'), indent=1)
print('\n# json bancada/largada_medido_%s.json' % ROT)
