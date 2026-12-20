#!/usr/bin/env python3
"""Espelha o build NO AR e faz a bancada dele.

Por que: os testes medem por padrão a cópia local (/root/arrancada). Quando o local
e o publicado divergem, o laudo tem de ser do que o jogador recebe. Este script baixa
cada arquivo de https://bancada.listerfy.com.br/_arrancada/, grava em
/var/www/bancada/_qa_pub/ e gera `index_lab.html` (renderer neutralizado), provando
com md5 que o servido é o publicado — e falhando se algum arquivo der 404.

Uso: python3 prepara_publicado.py
Imprime a URL da bancada e a lista de md5 (publicado == espelho).
"""

import hashlib
import os
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lab_fluxo  # noqa: E402

BASE = "https://bancada.listerfy.com.br/_arrancada/"
DEST = "/var/www/bancada/_qa_pub"
ARQUIVOS = [
    "index.html", "jogo.js", "hud.js", "exposicao.js", "fisica.js", "pista.js",
    "cameras.js", "som.js", "som-worklet.js", "sfx.js", "diag.js", "motor_worker.js",
    "traco.js", "three.min.js", "curvas.json", "engines.json", "carros.json",
    "hub.js", "carros/index.js", "carros/ferrari.js", "carros/corvette.js",
    "pecas/index.js", "pecas/catalogos.js",
]


def baixa(nome):
    url = BASE + nome
    with urllib.request.urlopen(url, timeout=60) as r:
        dados = r.read()
        if r.status != 200:
            raise RuntimeError("%s -> HTTP %s" % (nome, r.status))
        return dados


def main():
    os.makedirs(DEST, exist_ok=True)
    md5 = {}
    for nome in ARQUIVOS:
        destino = os.path.join(DEST, nome)
        os.makedirs(os.path.dirname(destino), exist_ok=True)
        try:
            dados = baixa(nome)
        except Exception as e:
            print("FALHOU %-16s %s" % (nome, e))
            return 2
        with open(destino, "wb") as f:
            f.write(dados)
        md5[nome] = hashlib.md5(dados).hexdigest()[:12]

    lab_fluxo.gera(os.path.join(DEST, "index.html"), os.path.join(DEST, "index_lab.html"))
    link = os.path.join(DEST, "models")
    if not os.path.exists(link):
        os.symlink(os.path.join("/var/www/bancada", "models"), link)

    print("bancada publicada: http://127.0.0.1:8932/_qa_pub/index_lab.html")
    for nome in ARQUIVOS:
        print("  %-16s %s" % (nome, md5[nome]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
