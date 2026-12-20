from PIL import Image
import numpy as np

im = Image.open('/root/lab-cru/_print_otica.png').convert('RGB')
a = np.array(im)
h, w, _ = a.shape
x0, y0, x1, y1 = 280, h - 260, 620, h - 20
sub = a[y0:y1, x0:x1]
r = sub[:, :, 0].astype(int)
g = sub[:, :, 1].astype(int)
b = sub[:, :, 2].astype(int)

verm = (r > 90) & (r > g + 40) & (r > b + 40)
ys, xs = np.nonzero(verm)
print("pixels vermelhos:", len(xs))
if len(xs):
    print("bbox vermelho x[%d,%d] y[%d,%d]" % (xs.min(), xs.max(), ys.min(), ys.max()))
    print("centroide vermelho", int(xs.mean()), int(ys.mean()))

cinza = (r > 70) & (r < 140) & (np.abs(r - g) < 16) & (np.abs(g - b) < 16)
ys2, xs2 = np.nonzero(cinza)
print("pixels cinza:", len(xs2))
if len(xs2):
    print("bbox cinza x[%d,%d] y[%d,%d]" % (xs2.min(), xs2.max(), ys2.min(), ys2.max()))

# estima o centro do aro pelo ponto medio do bbox cinza (o anel domina)
cx = (xs2.min() + xs2.max()) / 2.0
cy = (ys2.min() + ys2.max()) / 2.0
print("centro estimado", cx, cy)
import math
if len(xs):
    dx = xs - cx
    dy = ys - cy
    rad = np.sqrt(dx * dx + dy * dy)
    ang = np.degrees(np.arctan2(dy, dx)) % 360
    print("raio vermelho  min/med/max: %.1f / %.1f / %.1f" % (rad.min(), rad.mean(), rad.max()))
    print("angulo vermelho min/med/max: %.1f / %.1f / %.1f" % (ang.min(), ang.mean(), ang.max()))
if len(xs2):
    dx2 = xs2 - cx
    dy2 = ys2 - cy
    rad2 = np.sqrt(dx2 * dx2 + dy2 * dy2)
    ang2 = np.degrees(np.arctan2(dy2, dx2)) % 360
    # só o anel externo (raio alto)
    anel = rad2 > rad2.max() * 0.72
    print("raio do ANEL  min/med/max: %.1f / %.1f / %.1f" % (rad2[anel].min(), rad2[anel].mean(), rad2[anel].max()))
    nascer = anel & (ang2 > 300) & (ang2 < 360)
    print("anel entre 300-360 deg: %d pixels" % nascer.sum())
