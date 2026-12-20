import numpy as np, colorsys
from PIL import Image

def mapa(path, cols=90, rows=34):
    im = Image.open(path).convert("RGB").resize((cols, rows), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)/255.0
    linhas=[]
    for y in range(rows):
        ln=""
        for x in range(cols):
            r,g,b = a[y,x]
            mx=max(r,g,b); mn=min(r,g,b)
            s=0 if mx<1e-6 else (mx-mn)/mx
            v=mx
            if s<0.18:
                ln += " .:-=+*#%@"[min(9,int(v*10))]
            else:
                h,_,_=colorsys.rgb_to_hsv(r,g,b); hd=h*360
                if hd<20 or hd>=340: c="R"
                elif hd<45: c="O"
                elif hd<70: c="Y"
                elif hd<160: c="G"
                elif hd<200: c="C"
                elif hd<260: c="B"
                else: c="M"
                # intensidade: minuscula = escuro, MAIUSCULA = claro
                ln += c if v>0.45 else c.lower()
        linhas.append(ln)
    return "\n".join(linhas)

for f,rot in [("30-garagem","GARAGEM 1440x900"),("31-corrida","CORRIDA largada"),("32-corrida-andando","CORRIDA andando")]:
    print("="*100); print(rot)
    print(mapa(f"/root/arrancada/conhecimento/portao15/{f}.png"))
