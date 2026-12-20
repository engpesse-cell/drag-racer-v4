import sys, numpy as np, trimesh
for f in sys.argv[1:]:
    sc = trimesh.load(f, force='scene')
    tri = 0
    nomes = []
    for nome, g in sc.geometry.items():
        tri += len(g.faces)
        nomes.append(nome)
    nd = sum(1 for n in sc.graph.nodes_geometry)
    print(f.split('/')[-1], 'geoms=%d nos=%d tris=%d' % (len(sc.geometry), nd, tri),
          'bb=%s/%s' % (np.round(sc.bounds[0], 3).tolist(), np.round(sc.bounds[1], 3).tolist()))
    alvo = [n for n in nomes if any(k in n.lower() for k in ('rim', 'wheel', 'tire', 'centre', 'nut', 'brake'))]
    print('  rodas:', alvo[:12], '...' if len(alvo) > 12 else '')
