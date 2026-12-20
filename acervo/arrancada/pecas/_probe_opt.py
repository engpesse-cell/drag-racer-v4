import sys, numpy as np, trimesh
F='/var/www/bancada/models/ferrari-opt.glb'
sc = trimesh.load(F, force='scene')
print('geoms', len(sc.geometry))
for nome, g in sc.geometry.items():
    g = g.copy()
    try: g.merge_vertices()
    except Exception: pass
    comps = trimesh.graph.connected_components(g.edges_unique, min_len=1)
    print('%s tris=%d comps=%d bboxmin=%s bboxmax=%s' % (nome, len(g.faces), len(comps),
        np.round(g.bounds[0],3).tolist(), np.round(g.bounds[1],3).tolist()))
    grandes = sorted(comps, key=lambda c: -len(c))[:8]
    k = 0
    for c in grandes:
        sub = g.submesh([c], append=True)
        b = sub.bounds; t = b[1]-b[0]; cc = (b[0]+b[1])/2
        print('   comp#%d tris=%d centro=%s tam=%s' % (k, len(sub.faces), np.round(cc,3).tolist(), np.round(t,3).tolist()))
        k += 1
