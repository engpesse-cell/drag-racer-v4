import json, base64, numpy as np
d = json.load(open('/root/arrancada/bancada/largada_som.json'))
for r in d:
    if r['id'] == 'civic':
        x = np.frombuffer(base64.b64decode(r['soPneu']['pcm16']), dtype='<i2').astype(float) / 32767
        print(r['id'], 'ref' if r['ref'] else 'real', 'len', len(x))
        linha = []
        for i in range(0, 900 * 48, 48 * 24):      # janelas de 24 ms
            w = x[i:i + 48 * 24]
            db = 20 * np.log10(np.sqrt(np.mean(w * w)) + 1e-9)
            linha.append('%dms:%d' % (i // 48, round(db)))
        print('  ', ' '.join(linha))
