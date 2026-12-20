#!/usr/bin/env python3
"""Recorta o carro da arte da garagem (3/4) para o painel de preview da garagem.

Fonte: arte/lote/v4/gerados/garagem_s20261116_v3.png (1536x864).
O carro é azul saturado; o resto do galpão é cinza/vermelho fraco. O bbox do azul dá o
carro; a margem de 4% guarda as rodas e a asa. Saída: arte/lote/garagem-carro-3q.png
"""
import numpy as np
from PIL import Image

ORIG = "/root/arrancada/arte/lote/v4/gerados/garagem_s20261116_v3.png"
DEST = "/root/arrancada/arte/lote/garagem-carro-3q.png"

im = Image.open(ORIG).convert("RGB")
a = np.asarray(im).astype(np.int16)
R, G, B = a[:, :, 0], a[:, :, 1], a[:, :, 2]
azul = (B > 90) & ((B - R) > 45) & ((B - G) > 30)
ys, xs = np.where(azul)
print("pixels de carro:", int(azul.sum()))
print("bbox %d..%d x %d..%d (origem %dx%d)" % (xs.min(), xs.max(), ys.min(), ys.max(),
                                               im.width, im.height))
m = 0.04
x0 = max(0, int(xs.min() - im.width * m))
x1 = min(im.width, int(xs.max() + im.width * m))
y0 = max(0, int(ys.min() - im.height * m))
y1 = min(im.height, int(ys.max() + im.height * m))
crop = im.crop((x0, y0, x1, y1))
crop.resize((880, 495), Image.LANCZOS).save(DEST)
print("crop %dx%d -> %s (880x495)" % (crop.width, crop.height, DEST))
