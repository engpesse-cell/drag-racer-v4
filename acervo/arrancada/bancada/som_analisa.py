#!/usr/bin/env python3
"""som_analisa.py — lê o PCM cru (som_medido.jsonl) e devolve a assinatura por motor.

Separa MEDIÇÃO (browser, caro) de ANÁLISE (numpy, barato): se a VM matar o browser no
meio, o que já foi capturado continua medível. Foi o que salvou o vr6.
"""
import base64, json, sys, wave, os
import numpy as np

JSONL = '/root/arrancada/bancada/som_medido.jsonl'
WAVDIR = '/root/arrancada/bancada/som_wav'
rows = [json.loads(l) for l in open(JSONL)]
quer_wav = '--wav' in sys.argv


def analisa(pcm, sr, rpm, cil):
    freqs = np.fft.rfftfreq(16384, 1 / sr)
    jan = np.hanning(16384)
    acc = np.zeros(len(freqs)); n = 0
    for s in range(0, len(pcm) - 16384, 8192):
        acc += np.abs(np.fft.rfft(pcm[s:s + 16384] * jan)); n += 1
    mag = acc / max(1, n)
    energia = mag ** 2
    total = energia.sum()
    centros = 31.5 * 2 ** (np.arange(0, 30) / 3.0)
    faixas = []
    for c in centros:
        lo, hi = c / 2 ** (1 / 6), c * 2 ** (1 / 6)
        m = (freqs >= lo) & (freqs < hi)
        faixas.append(float(energia[m].sum() / max(1e-30, total)))
    return {
        'rpm': int(rpm), 'tiroHz': round((rpm / 60) * (cil / 2), 1),
        'centroideHz': round(float((freqs * mag).sum() / max(1e-12, mag.sum())), 1),
        'bandas': {f'{lo}-{hi}': round(100 * float(energia[(freqs >= lo) & (freqs < hi)].sum() / max(1e-30, total)), 1)
                   for lo, hi in [(20, 100), (100, 300), (300, 800), (800, 2000), (2000, 6000), (6000, 20000)]},
        'assinaturaDB': 10 * np.log10(np.array(faixas) + 1e-9)}


print('%-8s %-3s %6s %8s %8s %9s' % ('carro', 'cil', 'rpm', 'tiroHz', 'centrHz', '% <300Hz'))
assin = {}
for r in rows:
    if 'erro' in r:
        print('%-8s ERRO %s' % (r['id'], r['erro'])); continue
    pts = []
    for pt in r['pontos']:
        pcm = np.frombuffer(base64.b64decode(pt['pcm16']), dtype='<i2').astype(np.float32) / 32767.0
        a = analisa(pcm, 48000, pt['rpm'], r['cil'])   # MEDIDO: PCM sai a 48 kHz (1024 amostras = 21,3 ms)
        a['picoAmp'] = pt['pico']
        pts.append(a)
        if quer_wav:
            os.makedirs(WAVDIR, exist_ok=True)
            with wave.open(os.path.join(WAVDIR, '%s_%d.wav' % (r['id'], pt['alvoRpm'])), 'wb') as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(pt['sr'])
                w.writeframes((np.clip(pcm, -1, 1) * 32767).astype('<i2').tobytes())
        abaixo300 = a['bandas']['20-100'] + a['bandas']['100-300']
        print('%-8s %-3d %6d %8.1f %8.1f %9.1f' % (r['id'], r['cil'], a['rpm'], a['tiroHz'], a['centroideHz'], abaixo300))
    alto = max(pts, key=lambda x: x['rpm'])
    assin[r['id']] = alto['assinaturaDB']

ks = list(assin)
if len(ks) > 1:
    print('\n# distância entre motores (dB RMS em 1/3 de oitava, giro alto) — audível acima de ~3 dB')
    print('%-8s' % '' + ''.join('%8s' % k[:7] for k in ks))
    for a in ks:
        print('%-8s' % a[:8] + ''.join('%8.1f' % (0.0 if a == b else float(np.sqrt(np.mean((assin[a] - assin[b]) ** 2))))
                                       for b in ks))
