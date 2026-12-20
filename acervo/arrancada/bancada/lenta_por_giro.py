#!/usr/bin/env python3
"""lenta_kohler.py — o PCM do engine_sim em função do giro (onde a lenta fica audível).

Motivo: o Kohler a 576 rpm sai quase mudo na bancada. Antes de culpar o worklet, medir o
que o motor entrega em 700/850/1000/1300 rpm — a lenta real do jogo é ~850.
"""
import json, time
from playwright.sync_api import sync_playwright

URL = 'https://bancada.listerfy.com.br/_arrancada/_bancada_som.html?nc=%d' % int(time.time())
eng = {e['id']: e for e in json.load(open('/root/arrancada/engines.json'))}

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--disable-dev-shm-usage', '--no-sandbox'])
    pg = nav.new_page()
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    pg.wait_for_function('window.__prontoBancada === true', timeout=60000)
    res = {}
    for cid in ('kohler', 'shovel', 'civic'):
        e = eng[cid]
        c = {'id': cid, 'mr': e['mr'], 'node': e['node'], 'redline': e['redline']}
        res[cid] = pg.evaluate("""async (c) => {
            const mod = await createEngineSim({ locateFile: f => '/' + f });
            const out = [];
            for (const rpm of [700, 850, 1000, 1300, 2000]) {
              const m = await pcmDoMotor(c, mod, rpm, 0.8);
              let pk = 0, sq = 0, n = 0;
              for (const b of m.blocos) for (const x of b) { const a = Math.abs(x); if (a > pk) pk = a; sq += x * x; n++; }
              out.push({ rpm, pico: +pk.toFixed(4), rms: +Math.sqrt(sq / n).toFixed(4) });
            }
            return out;
        }""", c)
    nav.close()

print('%-8s %6s %8s %8s %10s' % ('carro', 'rpm', 'pico', 'rms', 'rms dBFS'))
for cid, arr in res.items():
    for r in arr:
        import math
        print('%-8s %6d %8.4f %8.4f %10.1f' % (cid, r['rpm'], r['pico'], r['rms'],
                                               20 * math.log10(r['rms'] + 1e-9)))
