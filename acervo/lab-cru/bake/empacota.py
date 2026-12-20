#!/usr/bin/env python3
"""Empacota as células WAV num único banco.pcm (Int16 LE mono) + banco.json com offsets.
Um arquivo só = um fetch. O player fatia do blob e monta AudioBuffer por célula sob demanda."""
import json, os, sys, wave
import numpy as np

SRC = sys.argv[1] if len(sys.argv) > 1 else '/root/lab-cru/bake/cellas'
DST = sys.argv[2] if len(sys.argv) > 2 else '/var/www/bancada/_lab-inercia/banco'
INDICE = '/root/lab-cru/bake/indice.json'

os.makedirs(DST, exist_ok=True)
meta = json.load(open(INDICE))
rpms = meta['rpms']; thrs = meta['thrs']
taxa = None
blocos = []
cellas = []
off = 0
faltando = 0
for rpm in rpms:
    for thr in thrs:
        nome = 'ferrari_%05d_%03d.wav' % (rpm, int(round(thr * 100)))
        cam = os.path.join(SRC, nome)
        if not os.path.exists(cam):
            faltando += 1
            cellas.append(None)
            continue
        with wave.open(cam, 'rb') as w:
            n = w.getnframes(); tx = w.getframerate()
            if taxa is None: taxa = tx
            if tx != taxa: raise SystemExit('taxa diferente: %s %d' % (nome, tx))
            x = np.frombuffer(w.readframes(n), dtype='<i2')
        blocos.append(x)
        cellas.append({'off': off, 'n': int(n), 'rpm': rpm, 'thr': thr,
                       'rms': round(float(np.sqrt(((x.astype(np.float32) / 32768) ** 2).mean())), 4)})
        off += n

if faltando:
    print('AVISO: %d células faltando' % faltando)
if not blocos:
    raise SystemExit('nada para empacotar')

pcm = np.concatenate(blocos).astype('<i2')
open(os.path.join(DST, 'banco.pcm'), 'wb').write(pcm.tobytes())
json.dump({'carro': 'ferrari', 'taxa': taxa, 'seg': round(max(c['n'] for c in cellas if c) / taxa, 3),
           'rpms': rpms, 'thrs': thrs, 'cellas': cellas,
           'amostras': int(pcm.size), 'bytes': int(pcm.nbytes),
           'fonte': 'engine_sim f136_v8 pré-renderizado (não é banco de gravações)'},
          open(os.path.join(DST, 'banco.json'), 'w'), indent=1)
print('banco.pcm: %.1f MB · %d células · %d amostras · %.2f s por célula · taxa %d'
      % (pcm.nbytes / 1e6, len(blocos), pcm.size, max(c['n'] for c in cellas if c) / taxa, taxa))
