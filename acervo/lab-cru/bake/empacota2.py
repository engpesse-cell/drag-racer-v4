#!/usr/bin/env python3
"""Empacota as células (puxada fatiada) num único banco.pcm Int16 mono + banco.json.
Índice em colunas de carga: dentro de cada carga as células ficam ORDENADAS por giro medido,
porque a varredura não gera giros igualmente espaçados."""
import json, os, sys, wave
import numpy as np

SRC = sys.argv[1] if len(sys.argv) > 1 else '/root/lab-cru/bake/cellas3'
DST = sys.argv[2] if len(sys.argv) > 2 else '/var/www/bancada/_lab-inercia/banco'
INDICE = sys.argv[3] if len(sys.argv) > 3 else '/root/lab-cru/bake/indice3.json'

os.makedirs(DST, exist_ok=True)
# A FONTE DE VERDADE É O DIRETÓRIO: os WAV se chamam ..._t<thr>_r<rpm>.wav, então o índice é
# reconstruído mesmo que a última rodada de puxada tenha sido parcial (já aconteceu: rodei só
# algumas cargas e o indice.json ficou incompleto).
import glob, re
cellas = []
for cam0 in glob.glob(os.path.join(SRC, '*_t*_r*.wav')):
    m = re.search(r'_t(\d{3})_r(\d{5,6})\.wav$', os.path.basename(cam0))
    if not m: continue
    cellas.append({'arquivo': os.path.basename(cam0), 'thr': int(m.group(1)) / 100.0,
                   'rpm': float(m.group(2))})
if not cellas:
    raise SystemExit('nenhuma célula em ' + SRC)
print('células encontradas no diretório:', len(cellas))

colunas = {}
for c in cellas:
    colunas.setdefault(c['thr'], []).append(c)

taxa = None
off = 0
blocos = []
saida = []
for thr in sorted(colunas.keys()):
    lista = sorted(colunas[thr], key=lambda c: c['rpm'])
    col = []
    for c in lista:
        cam = os.path.join(SRC, c['arquivo'])
        with wave.open(cam, 'rb') as w:
            n = w.getnframes(); tx = w.getframerate()
            if taxa is None: taxa = tx
            if tx != taxa: raise SystemExit('taxa diferente em ' + c['arquivo'])
            x = np.frombuffer(w.readframes(n), dtype='<i2')
        blocos.append(x)
        rms = round(float(np.sqrt(((x.astype(np.float32) / 32768) ** 2).mean())), 4)
        col.append({'rpm': c['rpm'], 'off': off, 'n': int(n), 'rms': rms})
        off += n
    saida.append({'thr': thr, 'cellas': col})

pcm = np.concatenate(blocos).astype('<i2')
open(os.path.join(DST, 'banco.pcm'), 'wb').write(pcm.tobytes())
nCel = sum(len(c['cellas']) for c in saida)
json.dump({'carro': 'ferrari', 'taxa': taxa,
           'seg': round(saida[0]['cellas'][0]['n'] / taxa, 3),
           'colunas': saida, 'amostras': int(pcm.size), 'bytes': int(pcm.nbytes),
           'fonte': 'engine_sim f136_v8 — puxada de dinamômetro pré-renderizada (não é gravação, não é síntese nossa)'},
          open(os.path.join(DST, 'banco.json'), 'w'))
print('banco.pcm: %.1f MB · %d células · %d cargas · %.2f s por célula'
      % (pcm.nbytes / 1e6, nCel, len(saida), saida[0]['cellas'][0]['n'] / taxa))
for c in saida:
    rg = [x['rpm'] for x in c['cellas']]
    print('  carga %.2f: %2d células | giro %.0f a %.0f' % (c['thr'], len(rg), min(rg), max(rg)))
