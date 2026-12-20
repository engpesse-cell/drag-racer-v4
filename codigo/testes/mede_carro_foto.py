#!/usr/bin/env python3
"""Mede o CARRO dentro da foto do painel (bbox por saturação) e converte para % do quadro.

Fonte: a foto que garagem-preview.js usa para o carro selecionado. O carro é o objeto
saturado/contrastado da foto (não a parede do galpão). Saída: bbox, fração da foto e
% do quadro da garagem que o carro ocupa no print de cada viewport.
"""
import json
import sys

import numpy as np
from PIL import Image

SHOTS = {
    "1440x900": ("/root/arrancada/testes/shots/garagem-carro-1440x900.png", 1440, 900, (520, 292)),
    "390x844": ("/root/arrancada/testes/shots/garagem-carro-390x844.png", 390, 844, (390, 219)),
}

FOTO = "/root/arrancada/arte/lote/v4/gerados/largada_s20261116_v3.png"


def bbox_carro(caminho):
    im = Image.open(caminho).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    mx = a.max(axis=2)
    mn = a.min(axis=2)
    sat = (mx - mn) / np.maximum(mx, 1)
    # carro = pixels bem saturados (pintura/luzes) numa foto de galpão predominantemente cinza
    m = sat > 0.35
    if m.sum() < 2000:
        m = mx > np.percentile(mx, 92)
    ys, xs = np.where(m)
    bx = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
    area_bbox = (bx[2] - bx[0]) * (bx[3] - bx[1])
    return im.size, bx, area_bbox / (im.width * im.height)


if __name__ == "__main__":
    tam, bx, share = bbox_carro(FOTO)
    print("foto %s %s · bbox do carro %s · carro ocupa %.1f%% da foto" % (
        FOTO.split("/")[-1], tam, bx, share * 100))
    out = {"foto": FOTO, "foto_tam": tam, "bbox": bx, "share_foto": round(share, 4), "vp": {}}
    for nome, (arq, W, H, foto_area) in SHOTS.items():
        pct = 100.0 * (foto_area[0] * foto_area[1]) / (W * H)
        carro = pct * share
        out["vp"][nome] = {"foto_pct_quadro": round(pct, 2), "carro_pct_quadro": round(carro, 2)}
        print("   %s: foto = %.1f%% do quadro · carro = %.1f%% do quadro  (portão 5%%)  %s" % (
            nome, pct, carro, "PASS" if carro > 5 else "FAIL"))
    print(json.dumps(out, ensure_ascii=False))
