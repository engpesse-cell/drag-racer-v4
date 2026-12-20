"""Passa por TODOS os carros do jogo e reporta, com número, o que é produzido em cada um:
malhas no corpo, pivôs de roda, rodas do gabarito, caixa do carro. Tira print de cada um.

Uso: python3 probe_carros.py [id1 id2 ...]
Saída: JSON por carro + qa/carro_<id>.png
"""
import asyncio
import json
import os
import sys
from playwright.async_api import async_playwright

BASE = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro="
OUT = "/root/bancada-online/qa"
IDS = ["ferrari", "corvette", "2jz", "audi", "bmw", "ej22b", "ej25", "ls", "corsa16", "hayabusa"]

RESUMO = """() => {
  const T = window.THREE;
  const r = {rodasGabarito: window.__rodasGabarito || null,
             pivoGabarito: window.__rodasGabPivo || null,
             trace: window.__carroTrace || null};
  const g = (window.Pista && window.Pista.grupo) || null;
  if (!g) { r.semGrupo = true; return r; }
  const caixa = new T.Box3().setFromObject(g);
  const tam = caixa.getSize(new T.Vector3());
  r.carro = {comp:+tam.z.toFixed(2), larg:+tam.x.toFixed(2), alt:+tam.y.toFixed(2),
             yMin:+caixa.min.y.toFixed(3)};
  let malhas = 0, tris = 0, pivos = 0, rodasG = 0, nomes = [];
  g.traverse(n => {
    if (n.isMesh) { malhas++; const geo = n.geometry;
      tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3; }
    if (n.userData && n.userData.rodaGabarito) rodasG++;
    if (n.userData && n.userData.roda) { pivos++; if (nomes.length < 8) nomes.push(n.name); }
  });
  r.malhas = malhas; r.tris = Math.round(tris); r.pivos = pivos; r.rodasG = rodasG;
  r.nomesPivo = nomes;
  const fis = window.fis && window.fis.s;
  if (fis) r.estado = {v:+(fis.v||0).toFixed(2), wRoda:+(fis.wRoda||0).toFixed(1)};
  return r;
}"""


async def main():
    ids = sys.argv[1:] or IDS
    os.makedirs(OUT, exist_ok=True)
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        for cid in ids:
            pg = await b.new_page(viewport={"width": 900, "height": 520})
            logs = []
            pg.on("console", lambda m: logs.append(m.text))
            pg.on("pageerror", lambda e: logs.append("PAGEERROR " + str(e)))
            try:
                await pg.goto(BASE + cid, wait_until="domcontentloaded", timeout=120000)
                try:
                    await pg.wait_for_function(
                        "(window.__rodasGabarito && window.__rodasGabarito.montadas) || window.__carroTrace",
                        timeout=100000)
                except Exception:
                    pass
                await pg.wait_for_timeout(7000)
                d = await pg.evaluate(RESUMO)
                d["rodasLinha"] = [l for l in logs if "[RODAS]" in l][:4]
                d["erros"] = [l for l in logs if "PAGEERROR" in l or "404" in l or "404)" in l][:4]
                try:
                    await pg.screenshot(path=f"{OUT}/carro_{cid}.png", timeout=120000)
                except Exception as e:
                    d["printErro"] = str(e)[:120]
            except Exception as e:
                d = {"falhou": str(e)[:200]}
            res[cid] = d
            print("###", cid, json.dumps(d, ensure_ascii=False), flush=True)
            await pg.close()
        await b.close()
    open("/root/bancada-online/qa/carros.json", "w").write(json.dumps(res, indent=1))


asyncio.run(main())
