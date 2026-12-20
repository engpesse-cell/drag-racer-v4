#!/usr/bin/env python3
"""som_prova.py — prova do som na PÁGINA REAL (game em produção), carro por carro.

Mede a saída que o jogador ouve: sonda do Som (pós-worklet), canto de pneu, torcida e
nível da árvore/verde (sonda do SFX). Não é opinião: é RMS e espectro medidos no navegador.

Uso: python3 bancada/som_prova.py [id,id,...] [--url URL] [--json saida.json]
"""
import json, sys, time

URL = 'https://bancada.listerfy.com.br/_arrancada/?nc=' + str(int(time.time()))
ids = [a for a in sys.argv[1:] if not a.startswith('--')]
for i, a in enumerate(sys.argv):
    if a == '--url':
        URL = sys.argv[i + 1]
    if a == '--json':
        SAIDA = sys.argv[i + 1]
else:
    SAIDA = '/root/arrancada/bancada/som_prova.json'
if not ids:
    ids = ['kohler', 'shovel', 'civic', 'vr6']

import numpy as np
from playwright.sync_api import sync_playwright

SONDA = """() => {
  const s = window.Som, j = window.__jogo;
  const e = j ? j.estado() : null;
  const esp = s.espectro();
  let bandas = null;
  if (esp) {
    const f = esp.hzPorBin, db = esp.db, n = db.length;
    const soma = (lo, hi) => {          // energia média em dB na faixa
      let acc = 0, k = 0;
      for (let i = Math.max(1, Math.floor(lo / f)); i < Math.min(n, hi / f); i++) { acc += Math.pow(10, db[i] / 10); k++; }
      return k ? 10 * Math.log10(acc / k + 1e-12) : -120;
    };
    bandas = { baixo: soma(40, 160), medio: soma(200, 700), presenca: soma(900, 3000),
               pneu: soma(900, 2600), ar: soma(4000, 9000) };
  }
  return { rms: s.rms(), som: s.estado(), bandas: bandas,
           rpm: e && e.carro ? e.carro.rpm : 0, slip: e && e.carro ? e.carro.slip : 0,
           patinando: e && e.carro ? e.carro.patinando : false,
           v: e && e.carro ? e.carro.v : 0,
           fase: e && e.arvore ? e.arvore.fase : '', estado: e ? e.estado : '',
           sfx: window.SFX ? window.SFX.nivel() : 0 };
}"""


def mede_carro(pg, cid):
    reg = {'id': cid}
    pg.evaluate('(id) => window.__jogo.escolhe(id)', cid)
    # espera o motor carregar e o worklet rodar
    for _ in range(120):
        s = pg.evaluate('() => window.Som.estado()')
        if s.get('pronto') and s.get('rodando'):
            break
        time.sleep(0.25)
    reg['som_inicial'] = pg.evaluate('() => window.Som.estado()')
    time.sleep(1.2)

    # 1) marcha lenta (antes de acelerar)
    idle = [pg.evaluate(SONDA) for _ in range(8)]
    reg['lenta'] = {'rpm': int(np.median([x['rpm'] for x in idle])),
                    'rms': round(float(np.median([x['rms'] for x in idle])), 4),
                    'bandas': {k: round(float(np.median([x['bandas'][k] for x in idle if x['bandas']])), 1)
                               for k in ('baixo', 'medio', 'presenca', 'ar')} if idle[0]['bandas'] else None}

    # 2) árvore de largada e reação no verde — sonda do SFX
    pg.evaluate("() => window.SFX.toca('arvore')")
    time.sleep(0.05)
    n_arvore = max(pg.evaluate('() => window.SFX.nivel()') for _ in range(4))
    pg.evaluate("() => window.SFX.toca('verde')")
    time.sleep(0.05)
    n_verde = max(pg.evaluate('() => window.SFX.nivel()') for _ in range(6))
    reg['arvore'] = {'nivel_ambar': n_arvore, 'nivel_verde': n_verde}

    # 3) acelera: pega giro alto, patinagem e canto de pneu
    pg.evaluate('() => window.__jogo.gas(true)')
    amostras = []
    t0 = time.time()
    while time.time() - t0 < 7.0:
        amostras.append(pg.evaluate(SONDA))
        time.sleep(0.08)
    pg.evaluate('() => window.__jogo.gas(false)')

    alto = [a for a in amostras if a['rpm'] > 0.75 * max(x['rpm'] for x in amostras)]
    pat = [a for a in amostras if a['patinando'] or a['slip'] > 0.25]
    reg['giro_alto'] = {'rpm': int(np.median([x['rpm'] for x in alto])) if alto else 0,
                        'rms': round(float(np.median([x['rms'] for x in alto])), 4) if alto else 0,
                        'bandas': {k: round(float(np.median([x['bandas'][k] for x in alto if x['bandas']])), 1)
                                   for k in ('baixo', 'medio', 'presenca', 'ar')} if alto and alto[0]['bandas'] else None}
    reg['patinagem'] = {'amostras': len(pat),
                        'slip_max': round(float(max((x['slip'] for x in amostras), default=0)), 3),
                        'canto_max': round(float(max((x['som'].get('canto', 0) for x in amostras), default=0)), 3),
                        'rms_pneu_banda_max': round(float(max((x['bandas']['pneu'] for x in pat if x['bandas']), default=-120)), 1)}
    reg['torcida'] = {'media': round(float(np.mean([x['som'].get('torcida', 0) for x in amostras])), 3),
                      'max': round(float(max((x['som'].get('torcida', 0) for x in amostras), default=0)), 3)}
    reg['perdidos'] = int(np.mean([x['som'].get('perdidos', 0) for x in amostras]))
    return reg


saida = []
with sync_playwright() as p:
    nav = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required',
                                  '--disable-dev-shm-usage', '--no-sandbox',
                                  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = nav.new_page(viewport={'width': 900, 'height': 560})
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)[:200]))
    print('# abrindo ' + URL, flush=True)
    pg.goto(URL, wait_until='domcontentloaded', timeout=90000)
    print('# dom carregado', flush=True)
    pg.wait_for_function('window.__jogo && window.Som', timeout=90000)
    print('# jogo pronto', flush=True)
    # desbloqueia o áudio (o jogo liga o contexto no primeiro clique no canvas)
    pg.mouse.click(450, 300)
    time.sleep(1.0)
    for cid in ids:
        try:
            r = mede_carro(pg, cid)
        except Exception as e:
            r = {'id': cid, 'erro': str(e)[:300]}
        saida.append(r)
        with open(SAIDA, 'w') as fh:
            json.dump(saida, fh, indent=1)
        print('# %s ok' % cid, flush=True)
    print('erros de página:', erros[:3], file=sys.stderr)
    nav.close()

# ---------- tabela
print('\n%-8s %-6s %6s %6s %7s %7s %7s %7s %6s %6s' % (
    'carro', 'cil', 'lenta', 'RMS', 'baixo', 'medio', 'pres', 'ar', 'canto', 'torc'))
for r in saida:
    if 'erro' in r:
        print('%-8s ERRO %s' % (r['id'], r['erro'])); continue
    b = r['giro_alto']['bandas'] or {}
    print('%-8s %-6s %6d %6.3f %7.1f %7.1f %7.1f %7.1f %6.2f %6.2f' % (
        r['id'], r['som_inicial'].get('pilhado', ''), r['lenta']['rpm'],
        r['giro_alto']['rms'], b.get('baixo', -120), b.get('medio', -120), b.get('presenca', -120),
        b.get('ar', -120), r['patinagem']['canto_max'], r['torcida']['media']))

# ---------- distância entre carros (o critério do dono)
ok = [r for r in saida if 'erro' not in r and r['giro_alto']['bandas']]
if len(ok) > 1:
    ks = [r['id'] for r in ok]
    M = np.array([[r['giro_alto']['bandas'][k] for k in ('baixo', 'medio', 'presenca', 'ar')] for r in ok])
    print('\n# distância entre carros (dB RMS nas 4 faixas) — piso de audibilidade ~3 dB')
    print('%-8s' % '' + ''.join('%8s' % k[:7] for k in ks))
    for i, a in enumerate(ks):
        line = '%-8s' % a[:8] + ''.join('%8.1f' % (0.0 if i == j else float(np.sqrt(np.mean((M[i] - M[j]) ** 2))))
                                        for j in range(len(ks)))
        print(line)
print('\n# json: ' + SAIDA)
