import numpy as np, trimesh, sys
f = sys.argv[1] if len(sys.argv) > 1 else '/root/arrancada/models/bmw-opt.glb'
sc = trimesh.load(f, force='scene')
W = {}
for no in sc.graph.nodes_geometry:
    T, g = sc.graph[no]
    m = sc.geometry[g].copy()
    m.apply_transform(T)
    W[no] = m
alvos = [n for n in W if n.lower().startswith('rim')]
b = np.array([W[n].bounds for n in alvos])
lo, hi = b[:, 0, :].min(0), b[:, 1, :].max(0)
mid = (lo + hi) / 2
print('bbox total mm', ((hi - lo) * 1000).round(0), 'mid', (mid * 1000).round(0))
for n in alvos:
    m = W[n]
    c = m.triangles_center
    mask = np.logical_and(c[:, 0] < mid[0], c[:, 2] < mid[2])
    s = m.submesh([np.where(mask)[0]], append=True) if mask.any() else None
    n_c = 0 if s is None else len(s.faces)
    bb = None if s is None else (s.extents * 1000).round(0)
    print(f'{n:36s} tot={len(m.faces):5d} canto={n_c:5d} bbox={bb}')
