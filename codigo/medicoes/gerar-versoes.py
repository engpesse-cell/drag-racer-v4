#!/usr/bin/env python3
"""gerar-versoes.py — regera /root/arrancada/versoes.json a cada publicação.

Motivo medido (17/11 21:30): o versoes.json servido em bancada.listerfy.com.br estava
congelado em "2026-11-17T03:00:18" enquanto jogo.js/index.html som.js já tinham sido
reescritos às 20:03-20:52. O campo [build] que o navegador do dono manda para o log é
lido deste arquivo — com ele congelado, a "prova de build real" vira ficção: todo mundo
parece estar rodando a mesma versão de 18 h atrás, e não há como saber o que o dono testou.

Esquema (provado contra dois arquivos não alterados desde 03:00:18):
    log.js        md5[:8]=4545a979  == versoes.arquivos["log.js"]=4545a979
    log-worker.js md5[:8]=1f2f2565  == versoes.arquivos["log-worker.js"]=1f2f2565
Mesma lista de 19 arquivos e mesma ordem do original: nada novo entra, nada sai.
"""
import hashlib
import json
import os
import time

BASE = os.path.dirname(os.path.abspath(__file__))
ARQUIVOS = [
    "index.html", "jogo.js", "hub.js", "hud.js", "fisica.js", "pista.js", "som.js",
    "sfx.js", "carros.json", "curvas.json", "engines.json", "log.js", "log-worker.js",
    "carrega-jogo.js", "garagem-preview.js", "preview-garagem.js", "particulas.js",
    "cameras.js", "diag.js",
]


def h8(nome):
    with open(os.path.join(BASE, nome), "rb") as f:
        return hashlib.md5(f.read()).hexdigest()[:8]


def main():
    dados = {"gerado": time.strftime("%Y-%m-%dT%H:%M:%S"), "arquivos": {}}
    faltando = []
    for nome in ARQUIVOS:
        if not os.path.exists(os.path.join(BASE, nome)):
            faltando.append(nome)
            continue
        dados["arquivos"][nome] = h8(nome)
    saida = os.path.join(BASE, "versoes.json")
    with open(saida, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("versoes.json regerado: gerado=%s arquivos=%d" % (dados["gerado"], len(dados["arquivos"])))
    if faltando:
        print("AVISO: nao existem no diretorio: " + ", ".join(faltando))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
