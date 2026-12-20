import numpy as np, json
from PIL import Image
from scipy import ndimage

def carro(path):
    im=Image.open(path).convert("RGB"); a=np.asarray(im).astype(np.float32)/255.
    H,W,_=a.shape
    mx=a.max(axis=2);mn=a.min(axis=2)
    S=np.where(mx>1e-6,(mx-mn)/mx,0);V=mx
    # faixa do HUD (topo) e rodape do HUD (ultimas 140 linhas) fora
    mask=(S>0.30)&(V>0.10)
    mask[:100,:]=False
    mask=int(0) or mask
    mask=ndimage.binary_opening(mask,np.ones((3,3)))
    lab,n=ndimage.label(mask)
    if n==0: return {"px_carro":0,"pct_quadro":0.0,"bbox":None}
    sz=ndimage.sum(mask,lab,range(1,n+1)); k=int(np.argmax(sz))+1
    bl=(lab==k); ys,xs=np.where(bl)
    x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max()
    cor=a[bl].mean(axis=0)*255
    return {"px_carro":int(bl.sum()),"pct_px":round(100*float(bl.sum())/(W*H),2),
            "bbox":[int(x0),int(y0),int(x1),int(y1)],"bbox_w":int(x1-x0+1),"bbox_h":int(y1-y0+1),
            "pct_bbox":round(100*((x1-x0+1)*(y1-y0+1))/(W*H),2),
            "rgb":[round(float(c)) for c in cor],
            "pct_quadro":round(100*((x1-x0+1)*(y1-y0+1))/(W*H),2)}

out={}
for f in ["40-garagem-sem-ui","41-corrida-q0","42-corrida-q1","43-corrida-q2","44-corrida-q3","45-corrida-capo"]:
    try: out[f]=carro(f"/root/arrancada/conhecimento/portao15/{f}.png")
    except Exception as e: out[f]={"erro":str(e)[:80]}
print(json.dumps(out,indent=1))
