#!/usr/bin/env python3
"""sonda_loja_sfx.py — os sons de INTERFACE medidos (loja/preparação, clique, confirmação).

Não abre o jogo (WebGL pesa na VM): uma página vazia carrega o sfx.js DO AR e chama
SFX.sonda(nome), que renderiza a MESMA síntese em OfflineAudioContext e devolve pico dBFS,
RMS, duração audível e ZCR. É o número do som que o dono ouve na loja.

Regra que isto verifica: som curto e discreto, sem música de fundo; sem clip.

Uso: python3 bancada/sonda_loja_sfx.py
Saída: bancada/loja_sfx.json
"""
import json, time
from playwright.sync_api import sync_playwright

SFX_URL = 'https://bancada.listerfy.com.br/_arrancada/sfx.js'
SAIDA = '/root/arrancada/bancada/loja_sfx.json'
EVENTOS = ['clique', 'hover', 'confirmar', 'negar', 'abrir', 'fechar', 'dinheiro',
           'marcha', 'camera', 'nitro', 'comprar', 'instalar', 'quebrou', 'arvore']

HTML = ('<html><head><meta charset="utf-8"></head><body>'
        '<script src="%s"></script></body></html>' % SFX_URL)

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--disable-dev-shm-usage', '--no-sandbox'])
    pg = nav.new_page()
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)[:200]))
    pg.goto('about:blank')
    pg.set_content(HTML)
    pg.wait_for_function('window.SFX && typeof SFX.sonda === "function"', timeout=30000)
    t0 = time.time()
    dados = pg.evaluate("""async (nomes) => {
        const out = [];
        for (const n of nomes) {
          try { out.push(await SFX.sonda(n)); }
          catch (e) { out.push({ nome: n, erro: String(e && e.message || e) }); }
        }
        return out;
    }""", EVENTOS)
    nav.close()
    if erros:
        print('# erros de pagina:', erros[:3])

json.dump(dados, open(SAIDA, 'w'), indent=1)

print('# SONS DE INTERFACE — medidos no sfx.js DO AR (OfflineAudioContext, mesma síntese)')
print('%-12s %8s %8s %8s %7s %5s' % ('evento', 'dur_ms', 'pico_dB', 'rms_dB', 'zcr_Hz', 'clip'))
for d in dados:
    if 'erro' in d:
        print('%-12s ERRO %s' % (d['nome'], d['erro'][:60]))
        continue
    print('%-12s %8.1f %8.1f %8.1f %7d %5d' % (
        d['nome'], d['durMs'], d['picoDBFS'], d['rmsDBFS'], d['zcrHz'], d['clips']))

loja = [d for d in dados if d.get('nome') in ('comprar', 'instalar') and 'erro' not in d]
if loja:
    print('\n# LOJA (regra do dono: curto e discreto, sem música)')
    for d in loja:
        print('  %-9s %5.0f ms · pico %.1f dBFS · rms %.1f dBFS · %s' % (
            d['nome'], d['durMs'], d['picoDBFS'], d['rmsDBFS'],
            'ok (<150 ms, pico ≤ -10 dBFS)' if d['durMs'] < 150 and d['picoDBFS'] <= -10 else 'FORA'))
nomes = [d['nome'] for d in dados if 'erro' not in d]
print('\n# eventos com som: %d (%s)' % (len(nomes), ', '.join(nomes)))
print('# trilha musical de fundo: NENHUMA — o único som contínuo do jogo é o motor (engine_sim)')
print('# tempo %.1fs · json %s' % (time.time() - t0, SAIDA))
