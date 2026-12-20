#!/usr/bin/env python3
"""largada_relatorio.py — lê largada_som.json e fecha os números do canto, sem re-render.
Portões: corpo (pico-10 dB), audível (pico-25 dB), cauda (acima de -60 dBFS).
"""
import base64, json, subprocess, wave
import numpy as np

SR = 48000
d = json.load(open('/root/arrancada/bancada/largada_som.json'))
spec = {}
for r in d:
    pass
N, HOP = 1024, 512

def jan(x):
    n = (len(x) - N) // HOP + 1
    return np.array([20 * np.log10(np.sqrt(np.mean(x[i * HOP:i * HOP + N] ** 2) + 1e-18) + 1e-9) for i in range(n)])

def dur(dp, thr):
    idx = np.where(dp >= thr)[0]
    return 0 if not len(idx) else (idx[-1] - idx[0] + 1) * HOP * 1000 / SR, idx

def banda(x, lo, hi):
    w = x * np.hanning(len(x)); sp = np.abs(np.fft.rfft(w)); f = np.fft.rfftfreq(len(x), 1 / SR)
    m = (f >= lo) & (f < hi); return float(np.sqrt(np.sum(sp[m] ** 2)))

print('%-8s %-5s %8s %9s %9s %9s %9s %9s %9s' % ('carro', 'cen', 'pico', 'corpo_ms', 'audiv_ms',
                                                  'cauda_ms', 'motor', 'voz', 'canto-mix'))
res = []
for r in d:
    cam = {k: np.frombuffer(base64.b64decode(r[k]['pcm16']), dtype='<i2').astype(np.float64) / 32767.0
           for k in ('mix', 'semPneu', 'soPneu', 'soVoz', 'soMotor')}
    dp = jan(cam['soPneu']); dm = jan(cam['mix']); dv = jan(cam['soVoz'])
    pico = float(dp.max())
    if pico < -80:
        print('%-8s %-5s %8s %9s %9s %9s %8.1f %8.1f %9s' % (r['id'], 'ref' if r['ref'] else 'real',
              '-120', '0', '0', '0', dm.max(), dv.max(), '0.0'))
        res.append({'id': r['id'], 'cen': 'ref' if r['ref'] else 'real', 'pico': None, 'corpo': 0, 'aud': 0, 'cauda': 0,
                    'motor': round(float(dm.max()), 1), 'voz': round(float(dv.max()), 1), 'banda': 0.0})
        continue
    corpo, _ = dur(dp, pico - 10)
    aud, idx = dur(dp, pico - 25)
    cauda, _ = dur(dp, -60)
    i = int(np.argmax(dp))
    bm = banda(cam['mix'][i * HOP:i * HOP + N], 900, 2600)
    bs = banda(cam['semPneu'][i * HOP:i * HOP + N], 900, 2600)
    sobe = round(20 * np.log10((bm + 1e-9) / (bs + 1e-9)), 1)
    print('%-8s %-5s %8.1f %9d %9d %9d %8.1f %8.1f %9.1f' % (r['id'], 'ref' if r['ref'] else 'real',
          pico, corpo, aud, cauda, dm[i], dv[i], sobe))
    res.append({'id': r['id'], 'cen': 'ref' if r['ref'] else 'real', 'pico': round(pico, 1), 'corpo': round(corpo),
                'aud': round(aud), 'cauda': round(cauda), 'motor': round(float(dm[i]), 1),
                'voz': round(float(dv[i]), 1), 'banda': sobe})

json.dump(res, open('/root/arrancada/bancada/largada_numeros.json', 'w'), indent=1)

# mp3 do mix de referência e do real, para o dono ouvir
for r in d:
    nome = 'largada_%s_%s_mix' % (r['id'], 'ref' if r['ref'] else 'real')
    wav = '/root/arrancada/bancada/prova_audio/%s.wav' % nome
    try:
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-b:a', '192k',
                        '/root/arrancada/bancada/prova_audio/%s.mp3' % nome], check=True)
        print('# mp3', nome)
    except Exception as e:
        print('# sem mp3 para', nome, e)
