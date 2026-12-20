import wave, numpy as np, json

w = wave.open("/root/lab-cru/_video_audio.wav")
sr = w.getframerate(); n = w.getnframes()
x = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float64) / 32768.0
w.close()
print("duração %.1f s · sr %d · rms %.1f dB" % (len(x) / sr, sr, 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)))

# espectro global (ignora o primeiro segundo, que ele disse ter gente falando)
seg = x[int(3 * sr):int(28 * sr)]
X = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))
f = np.fft.rfftfreq(len(seg), 1 / sr)
p = X ** 2; tot = p.sum() + 1e-20
bandas = {"<80": (0, 80), "80-160": (80, 160), "160-400": (160, 400), "400-1k": (400, 1000),
          "1k-3k": (1000, 3000), "3k-8k": (3000, 8000), "8k-16k": (8000, 16000)}
print("bandas %:", json.dumps({k: round(100 * p[(f >= a) & (f < b)].sum() / tot, 1) for k, (a, b) in bandas.items()}, ensure_ascii=False))
print("centróide %.0f Hz" % float((f * p).sum() / tot))
picos = []
for i in range(3, len(X) - 3):
    if f[i] < 40: continue
    if X[i] > X[i-1] and X[i] > X[i+1] and X[i] > X.max() * 0.03:
        picos.append((round(float(f[i]), 1), round(100 * p[i] / tot, 1)))
picos.sort(key=lambda t: -t[1])
print("picos principais (Hz, %):", picos[:10])

# janelas de 2 s: onde o motor está mais alto (para achar o trecho de acelerada)
for t0 in range(0, int(len(x) / sr) - 2, 4):
    s = x[t0 * sr:(t0 + 2) * sr]
    r = 20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9)
    print("t=%2ds rms %.0f dB" % (t0, r))
