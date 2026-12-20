import numpy as np, colorsys
from PIL import Image
from scipy import ndimage

def analisa(path, rotulo, topn=5):
    im = Image.open(path).convert("RGB")
    a = np.asarray(im).astype(np.float32)/255.0
    H,W,_ = a.shape
    r,g,b = a[:,:,0],a[:,:,1],a[:,:,2]
    mx=a.max(axis=2); mn=a.min(axis=2)
    Sat=np.where(mx>1e-6,(mx-mn)/np.maximum(mx,1e-6),0); V=mx
    msg = ndimage.uniform_filter(mx, size=9)
    contraste = np.abs(mx-msg)  # detalhe/estrutura
    mask = (Sat>0.30)&(V>0.10)
    mask = ndimage.binary_opening(mask, np.ones((3,3)))
    mask = ndimage.binary_closing(mask, np.ones((5,5)))
    lab,n = ndimage.label(mask)
    out={"arquivo":rotulo,"W":W,"H":H,"px_quadro":W*H,
         "media_rgb":[round(float(a[:,:,i].mean()*255)) for i in range(3)],
         "cinza_medio":round(float(mx.mean()*255),1),
         "pct_saturado":round(100*float(mask.mean()),2),"blobs":int(n)}
    if n==0:
        out["top"]=[]; return out
    sizes=ndimage.sum(mask,lab,range(1,n+1))
    ordem=np.argsort(sizes)[::-1][:topn]
    tops=[]
    for k in ordem:
        blob=(lab==k+1); ys,xs=np.where(blob)
        x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max()
        area=(x1-x0+1)*(y1-y0+1)
        cor=a[blob].mean(axis=0)*255
        hh,ss,vv=colorsys.rgb_to_hsv(*(cor/255))
        tops.append({"px":int(sizes[k]),"bbox":[int(x0),int(y0),int(x1),int(y1)],
                     "bbox_w":int(x1-x0+1),"bbox_h":int(y1-y0+1),
                     "pct_bbox":round(100*area/(W*H),2),"pct_px":round(100*sizes[k]/(W*H),2),
                     "rgb":[round(float(c)) for c in cor],"matiz_graus":round(hh*360),
                     "centro":[(int(x0)+int(x1))//2,(int(y0)+int(y1))//2]})
    out["top"]=tops
    return out

import json
paths=[("30-garagem","garagem"),("31-corrida","corrida largada"),("32-corrida-andando","corrida andando"),
       ("21-garagem-live","garagem(2)"),("20-boot","boot")]
res=[]
for f,rot in paths:
    try: res.append(analisa(f"/root/arrancada/conhecimento/portao15/{f}.png",rot))
    except Exception as e: res.append({"arquivo":rot,"erro":str(e)[:100]})
print(json.dumps(res,ensure_ascii=False,indent=1))
