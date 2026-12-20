
import trimesh, numpy as np
g = trimesh.load('/var/www/bancada/models/corvette-sem-rodas.glb', force='scene')
T=[]; 
for gn in g.geometry:
    m=g.geometry[gn]
    if not hasattr(m,"faces"): continue
    V=np.asarray(m.vertices); F=np.asarray(m.faces)
    if len(F)==0: continue
    T.append(V[F])
T=np.concatenate(T); print('tris', len(T))
def raio_y(x,z,y0):
    v0=T[:,0]; v1=T[:,1]; v2=T[:,2]
    # Moller-Trumbore com direcao (0,1,0)
    e1=v1-v0; e2=v2-v0
    h=np.array([1.0,0,0])*0  # nao: direcao d=(0,1,0)
    d=np.array([0.0,1.0,0.0])
    p=np.cross(d,e2)
    det=np.einsum('ij,ij->i',e1,p)
    ok=np.abs(det)>1e-12
    inv=np.zeros_like(det); inv[ok]=1.0/det[ok]
    s=np.array([x,y0,z])-v0
    u=np.einsum('ij,ij->i',s,p)*inv
    q=np.cross(s,e1)
    vv=np.einsum('j,ij->i',d,q)*inv
    t=np.einsum('ij,ij->i',e2,q)*inv
    m=(ok)&(u>=0)&(u<=1)&(vv>=0)&(u+vv<=1)&(t>0.02)
    return t[m].min() if m.any() else None
cantos={'di_E':(0.7728,1.3215,0.3219,0.3219),'di_D':(-0.7728,1.3215,0.3219,0.3219),
        'tr_E':(0.77,-1.2489,0.3318,0.3319),'tr_D':(-0.77,-1.2489,0.3318,0.3319)}
for nome,(x,z,hub,r) in cantos.items():
    t=raio_y(x,z,hub)
    teto=None if t is None else hub+t
    print(nome,'teto do arco', None if teto is None else round(float(teto),4),
          '| topo pneu', round(hub+r,4),
          '| folga', None if teto is None else round((teto-(hub+r))*1000,1),'mm')
