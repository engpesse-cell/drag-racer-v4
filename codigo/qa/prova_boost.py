#!/usr/bin/env python3
"""prova_boost.py — a sobrealimentacao chega no motor? Mede MAP, vazao de ar e torque com o
MESMO motor (subaru_ej25) em 3 condicoes de admissao.

Regra aprendida na marra: este wasm nao gosta de reuso — trocar pressao/regime no mesmo
motor sem reiniciar deixa a queima instavel (medido: repetibilidade de 170%). Portanto cada
caso roda em PAGINA NOVA (motor zero). Repetibilidade e reportada.

Uso: python3 qa/prova_boost.py http://127.0.0.1:8188
"""
import asyncio, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8188'
URL = BASE + '/_prova_boost.html'
ATM = 101325.0
CASOS = [('aspirado 1 atm/25C', ATM, 25.0),
         ('boost 0,50 bar/45C', ATM + 50000, 45.0),
         ('boost 1,05 bar/50C', ATM + 105000, 50.0)]

async def um_caso(pw, rpm, p_pa, t_c):
    b = await pw.chromium.launch()
    pg = await b.new_page()
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)))
    await pg.goto(URL, wait_until='load', timeout=60000)
    await pg.evaluate("() => window.__prova.boot()")
    await pg.wait_for_function("() => window.__prova.pronto() || window.__prova.erro()", timeout=180000)
    erro = await pg.evaluate("() => window.__prova.erro()")
    if erro:
        await b.close(); return {'erro': erro}
    r = await pg.evaluate("([p,t,r]) => window.__prova.medir(p,t,r)", [p_pa, t_c, rpm])
    r['erros'] = len(erros)
    await b.close()
    return r

async def main():
    async with async_playwright() as pw:
        print('rpm   caso                 -- admissao --')
        for rpm in (3200, 4500, 6000):
            linha = []
            for nome, p, t in CASOS:
                r = await um_caso(pw, rpm, p, t)
                if 'erro' in r:
                    print(f'{rpm:5d} {nome:20s} FALHOU: {r["erro"][:60]}'); continue
                r['nome'] = nome
                linha.append(r)
                cv = r['Nm'] * rpm * 6.28318 / 60 / 735.5
                print(f"{rpm:5d} {nome:20s} MAP {r['map']:6.3f} bar | dens {r['dens']:5.2f} g/m3 | "
                      f"plenum {r['tplen']:5.1f} C | ar {r['scfm']:6.1f} SCFM | VE {r['ve']:5.3f} | "
                      f"Nm {r['Nm']:6.1f} ± {r['desvio']:5.1f}")
            if len(linha) >= 2:
                base = linha[0]
                for r in linha[1:]:
                    print(f"      -> {r['nome']}: MAP +{(r['map']-base['map']):.2f} bar | "
                          f"ar {base['scfm']:.0f} -> {r['scfm']:.0f} SCFM "
                          f"(x{r['scfm']/max(1e-9,base['scfm']):.2f}) | "
                          f"torque {base['Nm']:.0f} -> {r['Nm']:.0f} Nm "
                          f"({100*(r['Nm']-base['Nm'])/max(1e-9,base['Nm']):+.0f}%)")

asyncio.run(main())
