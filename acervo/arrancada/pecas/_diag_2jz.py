import numpy as np, trimesh
sc = trimesh.load('/var/www/bancada/models/2jz-opt.glb', force='scene')
nos = ['3_Wheel_Scene_-_Root.004_0', 'esta80_wheel_chargespeed_esta80_chargespeed_',
       'esta80_wheel_chargespeed_�' ]
W = {}
for no in sc.graph.nodes_geometry:
    T, g = sc.graph[no]
    m = sc.geometry[g].copy(); m.apply_transform(T)
    W[no] = m
for no in W:
    if 'chargespeed' in no or 'Wheel' in no:
        m = W[no]
        print(f'--- {no[:50]} tris={len(m.faces)} ext={np.round(m.extents,3).tolist()}')
        c = m.triangles_center
        # 4 clusters em X,Z
        pa = np.percentile(c[:, 0], [5, 95]); pb = np.percentile(c[:, 2], [5, 95])
        cent = np.array([[pa[0], pb[0]], [pa[0], pb[1]], [pa[1], pb[0]], [pa[1], pb[1]]], float)
        P = c[:, [0, 2]]
        for _ in range(8):
            d = ((P[:, None, :] - cent[None]) ** 2).sum(axis=2)
            rot = np.argmin(d, axis=1)
            for k in range(4):
                if (rot == k).any():
                    cent[k] = P[rot == k].mean(axis=0)
        for k in range(4):
            sel = rot == k
            if sel.sum() < 20:
                continue
            pp = c[sel]
            hub = pp.mean(axis=0)
            d2 = pp - hub
            r = np.sqrt(d2[:, 0] ** 2 + d2[:, 2] ** 2)
            print(f'  q{k} faces={sel.sum():6d} ext={np.round(np.ptp(pp,axis=0),3).tolist()} '
                  f'hub={np.round(hub,3).tolist()} r: p5={np.percentile(r,5):.3f} '
                  f'p50={np.percentile(r,50):.3f} p95={np.percentile(r,95):.3f} max={r.max():.3f}')
            # eixo fino
            e = np.ptp(pp, axis=0)
            print(f'      eixo fino = {["X","Y","Z"][int(np.argmin(e))]}')
