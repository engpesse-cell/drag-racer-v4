#!/usr/bin/env python3
"""Demo das CAMADAS DE TURBO (isoladas, sem motor) — numeros validados com o GPT 18/11.

Roteiro de 3,2 s: lenta -> pe no fundo (spool) -> boost pleno -> solta o pe (BOV + surge).

Camadas e numeros (fonte: consulta ao gpt-6.2-sol, 18/11):
  assobio    1a ordem do eixo  N_tc/60  -> 500 Hz (30 mil rpm) a 1.917 kHz (115 mil rpm)
             amplitude: -15 a -25 dB abaixo do RMS do motor sob carga (aqui medido sozinho)
  sopro      1,5-7 kHz, ganho proporcional a vazao de ar
  descarga   0,8-6 kHz, ataque 8 ms, cauda 180 ms, 1 evento por soltada
  surge      13 pulsos/s (8-20 Hz), burst 0,35-3 kHz, 4 pulsos, -4 dB por pulso
Saida: qa/turbo_demo.wav 48 kHz mono.
"""
import math
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
DUR = 3.2
N = int(SR * DUR)
t = np.arange(N) / SR

# ---------------------------------------------------------------- envelope do enredo
def rampa(t0, t1, a, b):
    x = np.clip((t - t0) / max(1e-6, t1 - t0), 0, 1)
    return a + (b - a) * x

# giro do eixo do turbo (rpm): 32 mil em lenta -> 115 mil em boost pleno
rpm_eixo = np.where(t < 0.45, 32000.0,
           np.where(t < 1.70, rampa(0.45, 1.70, 32000.0, 115400.0),
           np.where(t < 2.60, 115400.0, rampa(2.60, 3.00, 115400.0, 40000.0))))
# boost (bar): 0,05 em lenta -> 1,05 pleno -> cai ao soltar
boost = np.where(t < 0.45, 0.05,
        np.where(t < 1.70, rampa(0.45, 1.70, 0.05, 1.05),
        np.where(t < 2.60, 1.05, rampa(2.60, 2.80, 1.05, 0.10))))
vazao = boost / 1.05                                   # 0..1

# ---------------------------------------------------------------- 1) ASSOBIO (1a ordem)
f_apito = rpm_eixo / 60.0                              # Hz = ordem 1 do eixo
fase = 2 * math.pi * np.cumsum(f_apito) / SR           # fase continua (sem estalo)
apito = (0.55 * np.sin(fase) + 0.25 * np.sin(2 * fase) + 0.10 * np.sin(3 * fase))
g_apito = 0.34 * (vazao ** 1.3)   # assobio e' o protagonista                        # so existe com carga
apito *= g_apito

# ---------------------------------------------------------------- 2) SOPRO (1,5-7 kHz)
ruido = np.random.default_rng(7).standard_normal(N)
sos = butter(4, [1500 / (SR / 2), 7000 / (SR / 2)], btype='band', output='sos')
sopro = sosfilt(sos, ruido) * 0.10 * (vazao ** 1.2)   # sopro por baixo, nunca por cima

# ---------------------------------------------------------------- 3) DESCARGA (BOV) na soltada
bov = np.zeros(N)
t0 = 2.60
i0 = int(t0 * SR)
L = int(0.28 * SR)
tt = np.arange(L) / SR
env = np.exp(-tt / 0.075) * (1 - np.exp(-tt / 0.006))          # ataque 6 ms, cauda ~180 ms
nz = np.random.default_rng(11).standard_normal(L)
sosb = butter(3, [800 / (SR / 2), 6000 / (SR / 2)], btype='band', output='sos')
bov[i0:i0 + L] += sosfilt(sosb, nz) * env * 0.42

# ---------------------------------------------------------------- 4) SURGE (stututu) no pe fora
surge = np.zeros(N)
pulso_periodo = 1.0 / 13.0                                      # 13 Hz
n_pulsos = 4
for k in range(n_pulsos):
    ts = 2.78 + k * pulso_periodo * (1 + 0.10 * (k % 2))        # +-10% de espacamento
    i = int(ts * SR)
    Lp = int(0.055 * SR)
    tp = np.arange(Lp) / SR
    e = np.exp(-tp / 0.012) * (1 - np.exp(-tp / 0.002))
    nzp = np.random.default_rng(20 + k).standard_normal(Lp)
    sosp = butter(3, [350 / (SR / 2), 3000 / (SR / 2)], btype='band', output='sos')
    ganho = 0.50 * (10 ** (-4.0 * k / 20.0))                    # -4 dB por pulso
    if i + Lp < N:
        surge[i:i + Lp] += sosfilt(sosp, nzp) * e * ganho

# ---------------------------------------------------------------- mistura e medida
mix = apito + sopro + bov + surge
mix = np.tanh(mix * 1.4) * 0.72
mix /= max(1e-9, np.max(np.abs(mix))) / 0.89                    # pico -1 dBFS
pcm = (mix * 32767).astype('<i2')

import wave
with wave.open('/root/arrancada/qa/turbo_demo.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(pcm.tobytes())

# ---------------------------------------------------------------- prova por banda
def bandas(x, ini, fim):
    seg = x[int(ini * SR):int(fim * SR)]
    F = np.fft.rfft(seg * np.hanning(len(seg)))
    f = np.fft.rfftfreq(len(seg), 1 / SR)
    p = np.abs(F) ** 2
    def e(a, b): return 10 * math.log10(max(1e-12, p[(f >= a) & (f < b)].sum()))
    return {k: round(e(*v), 1) for k, v in
            {'100-500': (100, 500), '500-1.5k': (500, 1500), '1.5-3k': (1500, 3000),
             '3-7k': (3000, 7000), '7-14k': (7000, 14000)}.items()}

print("turbo_demo.wav:", N, "amostras,", f"{DUR}s,", SR, "Hz")
print("apito   :", round(f_apito[0]), "Hz (lenta) ->", round(f_apito[int(2.0*SR)]), "Hz (boost pleno)")
print("pico    :", round(float(np.max(np.abs(mix))), 3))
print("energia por banda (dB), janelas:")
for nome, (a, b) in {'lenta 0,2-0,4': (0.2, 0.4), 'spool 0,6-1,6': (0.6, 1.6),
                     'pleno 1,8-2,5': (1.8, 2.5), 'soltada 2,60-2,85': (2.60, 2.85)}.items():
    print(f"  {nome:18s}", bandas(mix, a, b))
