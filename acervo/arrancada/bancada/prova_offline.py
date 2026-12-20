#!/usr/bin/env python3
"""prova_offline.py — prova determinística do som: PCM do engine_sim + cadeia real offline.

Não depende do fôlego da thread de áudio (esta VM vive sem memória): o OfflineAudioContext
renderiza igual em qualquer máquina. Mede por carro: motor, pneu, torcida, tudo junto e a
lenta; grava 1 s de cada camada em WAV/mp3 para o dono ouvir.

Uso: python3 bancada/prova_offline.py [id,id,...]
"""
import base64, json, os, subprocess, sys, time
import numpy as np
import wave
from playwright.sync_api import sync_playwright

URL = 'https://bancada.listerfy.com.br/_arrancada/_bancada_som.html?nc=%d' % int(time.time())
SAIDA = '/root/arrancada/bancada/prova_offline.json'
WAVDIR = '/root/arrancada/bancada/prova_audio'
ids = [a for a in sys.argv[1:] if not a.startswith('--')] or ['kohler', 'shovel', 'civic', 'vr6']
eng = {e['id']: e for e in json.load(open('/root/arrancada/engines.json'))}
carros = [{'id': i, 'nome': eng[i]['nome'], 'mr': eng[i]['mr'], 'node': eng[i]['node'],
           'redline': eng[i]['redline']} for i in ids]

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required',
                                  '--disable-dev-shm-usage', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 800, 'height': 500})
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)[:300]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    pg.wait_for_function('window.__prontoBancada === true', timeout=60000)
    print('# bancada offline; motores:', ', '.join(ids), flush=True)
    t0 = time.time()
    dados = pg.evaluate('(c) => window.__offline(c)', carros)
    nav.close()
    if erros:
        print('# erros:', erros[:3], file=sys.stderr)

json.dump(dados, open(SAIDA, 'w'), indent=1)
os.makedirs(WAVDIR, exist_ok=True)
for r in dados:
    if 'erro' in r:
        continue
    for camada in ('motor', 'pneu', 'torcida', 'tudo', 'lenta'):
        v = r.get(camada)
        if not v or 'pcm16' not in v:
            continue
        pcm = np.frombuffer(base64.b64decode(v['pcm16']), dtype='<i2')
        nome = '%s_%s' % (r['id'], camada)
        with wave.open(os.path.join(WAVDIR, nome + '.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000)
            w.writeframes(pcm.tobytes())

def L(x):
    return '%7.1f' % x if isinstance(x, (int, float)) else '      ?'

print('\n# CAMADAS ISOLADAS (dBFS medido na saída da cadeia)')
print('%-8s %-3s %8s %8s %8s %8s %8s' % ('carro', 'cil', 'motor', 'pneu', 'torcida', 'tudo', 'lenta'))
for r in dados:
    if 'erro' in r:
        print('%-8s ERRO %s' % (r['id'], r['erro'])); continue
    print('%-8s %-3s %s %s %s %s %s' % (r['id'], r.get('cil', '?'),
          L(r['motor']['dbfs']), L(r['pneu']['dbfs']), L(r['torcida']['dbfs']),
          L(r['tudo']['dbfs']), L(r['lenta']['dbfs'])))

print('\n# TORCIDA x MOTOR (o dono pediu volume baixo, sem competir)')
for r in dados:
    if 'erro' in r:
        continue
    d = r['torcida']['dbfs'] - r['motor']['dbfs']
    print('%-8s torcida %6.1f dBFS · motor %6.1f dBFS · diferença %+5.1f dB %s' % (
        r['id'], r['torcida']['dbfs'], r['motor']['dbfs'], d,
        'OK (abaixo do motor)' if d < -12 else 'ALTA: compete com o motor'))

print('\n# PNEU NA PATINAGEM (faixa 900–2600 Hz, % da energia)')
for r in dados:
    if 'erro' in r:
        continue
    print('%-8s pneu %5.1f%% · presença no tudo %5.1f%% · no motor puro %5.1f%%' % (
        r['id'], 100 * 10 ** (r['pneu']['pneu'] / 10), 100 * 10 ** (r['tudo']['pneu'] / 10),
        100 * 10 ** (r['motor']['pneu'] / 10)))

print('\n# ASSINATURA DO MOTOR (distribuição de energia, giro alto) — audível acima de ~3 dB')
chaves = ('baixo', 'medio', 'pres', 'agudo')
ok = [r for r in dados if 'erro' not in r]
M = np.array([[r['motor'][k] for k in chaves] for r in ok])
ks = [r['id'] for r in ok]
print('%-8s' % '' + ''.join('%8s' % k[:7] for k in ks))
for i, a in enumerate(ks):
    print('%-8s' % a[:8] + ''.join('%8.1f' % (0.0 if i == j else float(np.sqrt(np.mean((M[i] - M[j]) ** 2))))
                                   for j in range(len(ks))))
print('\n# tempo %.1fs · json %s · wavs %s' % (time.time() - t0, SAIDA, WAVDIR))
