import numpy as np
from PIL import Image
from scipy import ndimage
import json

def mede(caminho, rotulo):
    im = Image.open(caminho).convert("RGB")
    a = np.asarray(im).astype(np.float32) / 255.0
    H, W, _ = a.shape
    r, g, bl = a[:,:,0], a[:,:,1], a[:,:,2]
    mx = a.max(axis=2); mn = a.min(axis=2)
    S = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    V = mx
    # tinta de carroceria: saturada e clara o bastante, longe do cinza do asfalto
    mask = (S > 0.35) & (V > 0.12)
    # limpa ruido
    mask = ndimage.binary_opening(mask, np.ones((3,3)))
    lab, n = ndimage.label(mask)
    if n == 0:
        return {"arquivo": rotulo, "erro": "nenhum blob saturado"}
    sizes = ndimage.sum(mask, lab, range(1, n+1))
    k = int(np.argmax(sizes)) + 1
    blob = (lab == k)
    ys, xs = np.where(blob)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    bbox_area = (x1-x0+1) * (y1-y0+1)
    pix = int(blob.sum())
    # cor media do blob
    cor = a[blob].mean(axis=0)*255
    return {"arquivo": rotulo, "W": W, "H": H,
            "quadro_px": W*H,
            "bbox": [int(x0),int(y0),int(x1),int(y1)],
            "bbox_px": int(bbox_area),
            "pct_bbox": round(100*bbox_area/(W*H), 2),
            "pixels_carro": pix,
            "pct_pixels": round(100*pix/(W*H), 2),
            "cor_media_rgb": [round(float(c)) for c in cor],
            "blobs_total": int(n)}

out = []
for f, rot in [("/root/arrancada/conhecimento/portao15/02-garagem.png","garagem"),
               ("/root/arrancada/conhecimento/portao15/03-corrida.png","corrida"),
               ("/root/arrancada/conhecimento/portao15/01-menu.png","menu")]:
    try: out.append(mede(f, rot))
    except Exception as e: out.append({"arquivo":rot,"erro":str(e)[:120]})
print(json.dumps(out, indent=1))
