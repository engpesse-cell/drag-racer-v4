import glob, json, os, sys
import numpy as np

# FATIAMENTO: corta janelas curtas das puxadas cruas, uma por giro alvo em cada carga.
# Janela curta porque a varredura em plena carga anda ~2.200 rpm/s: janela de 1 s borrava a
# frequência (pico caía em ordem 1,3–1,9 em vez de 4). Com 0,35 s a deriva fica < 4%.
SRC = '/root/lab-cru/bake/raw'
DST = '/root/lab-cru/bake/cellas4'
# JANELA ADAPTATIVA: em plena carga a varredura anda ~2.200 rpm/s; uma janela fixa de 1 s borrava
# a frequência (pico em ordem 1,3) e uma de 0,35 s rejeitava quase tudo. Então tenta da maior para
# a menor e fica com a maior que respeita a deriva máxima. Janela curta em giro alto ainda tem
# muitos ciclos (0,18 s a 9.000 rpm = 27 revoluções); em giro baixo a varredura é lenta e cabe 0,5 s.
JANELAS = [float(x) for x in os.environ.get('JANELAS', '0.60,0.45,0.35,0.25,0.18,0.12').split(',')]
MAX_DERIVA = float(os.environ.get('MAX_DERIVA', '0.06'))   # 6% do giro dentro da janela
ALVOS = list(range(900, 9200, 300))
os.makedirs(DST, exist_ok=True)
for f in glob.glob(DST + '/*.wav'):
    os.remove(f)

import wave
cel = []
for jf in sorted(glob.glob(SRC + '/puxada_t*.json')):
    meta = json.load(open(jf))
    raw = np.fromfile(jf.replace('.json', '.raw'), dtype='<i2')
    bloco = meta['bloco']; taxa = meta['taxa']; rpms = np.array(meta['rpms'], dtype=np.float32)
    feitas = 0
    for alvo in ALVOS:
        i0 = None; melhorD = None; nJan = None; rpmReal = 0.0
        for jan in JANELAS:                       # da maior janela para a menor
            nJ = max(2, int(round(jan * taxa / bloco)))
            if nJ >= len(rpms): continue
            cand = [i for i in range(0, len(rpms) - nJ) if abs(rpms[i] - alvo) < max(80, alvo * 0.03)]
            if not cand: continue
            iC, dC = None, 1e9
            for i in cand:
                d = float(rpms[i:i + nJ].max() - rpms[i:i + nJ].min())
                if d < dC: dC, iC = d, i
            rpmC = float(rpms[iC:iC + nJ].mean())
            if dC <= rpmC * MAX_DERIVA:
                i0, melhorD, nJan, rpmReal = iC, dC, nJ, rpmC
                break                              # achou a maior janela que serve
        if i0 is None:
            continue
        seg = raw[i0 * bloco:(i0 + nJan) * bloco]
        nome = '%s_t%03d_r%05d.wav' % ('ferrari', int(meta['thr'] * 100), int(rpmReal))
        janelaUsada = round(nJan * bloco / taxa, 3)
        with wave.open(os.path.join(DST, nome), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(taxa)
            w.writeframes(seg.tobytes())
        x = seg.astype(np.float32) / 32768
        X = np.abs(np.fft.rfft(x * np.hanning(len(x))))
        fr = np.fft.rfftfreq(len(x), 1 / taxa)
        tot = (X ** 2).sum() + 1e-12
        ordem = rpmReal / 60.0
        def ener(f0, f1): return float(((X[(fr >= f0) & (fr < f1)]) ** 2).sum() / tot * 100)
        # energia nas ordens 4 e 8 (±6%) — é o que prova que o som segue o motor
        e4 = ener(ordem * 4 * 0.94, ordem * 4 * 1.06)
        e8 = ener(ordem * 8 * 0.94, ordem * 8 * 1.06)
        alto = ener(1000, 6000)
        cel.append({'arquivo': nome, 'thr': meta['thr'], 'rpm': round(rpmReal, 1),
                    'janela': janelaUsada, 'deriva': round(melhorD, 1),
                    'rms': round(float(np.sqrt((x ** 2).mean())), 4),
                    'ordem4': round(e4, 2), 'ordem8': round(e8, 2), 'alto': round(alto, 2),
                    'n': int(len(seg)), 'taxa': taxa})
        feitas += 1
    print('thr %.2f: %d células' % (meta['thr'], feitas))

json.dump({'carro': 'ferrari', 'janelas': JANELAS, 'cellas': cel},
          open('/root/lab-cru/bake/indice4.json', 'w'), indent=1)
print('total %d células · janelas tentadas %s · deriva máx %.0f%%' % (len(cel), JANELAS, MAX_DERIVA * 100))
if cel:
    print('energia na ordem 4: min %.2f%% / mediana %.2f%% / max %.2f%%'
          % (min(c['ordem4'] for c in cel), float(np.median([c['ordem4'] for c in cel])),
             max(c['ordem4'] for c in cel)))
    print('energia acima de 1 kHz: mediana %.2f%%' % float(np.median([c['alto'] for c in cel])))
