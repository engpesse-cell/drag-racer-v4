import json, base64, numpy as np
d = json.load(open('/root/arrancada/bancada/largada_som.json'))
for r in d:
    if r['id'] == 'civic' and not r['ref']:
        x = np.frombuffer(base64.b64decode(r['soPneu']['pcm16']), dtype='<i2').astype(float) / 32767
        print('amostras', len(x), 'max', np.max(np.abs(x)))
        for i in range(0, len(x), 2400):
            w = x[i:i + 2400]
            if len(w) < 100:
                break
            db = 20 * np.log10(np.sqrt(np.mean(w * w)) + 1e-9)
            print('%5d ms  %7.1f dBFS' % (i * 1000 // 48000, db))
