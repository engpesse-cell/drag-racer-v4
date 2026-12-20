import trimesh, numpy as np
sc = trimesh.load('/var/www/bancada/models/audi-opt.glb', force='scene')
m = None
for no in sc.graph.nodes_geometry:
    if no == 'Object_5':
        T, g = sc.graph[no]
        m = sc.geometry[g].copy()
        m.apply_transform(T)
print('no fuso ext (m):', np.round(m.extents, 4).tolist(), 'tris', len(m.faces))
c = m.triangles_center
mask = np.logical_and(c[:, 0] > 0, c[:, 2] < 0)
p = m.submesh([np.where(mask)[0]], append=True)
print('quadrante ext (m):', np.round(p.extents, 4).tolist(), 'tris', len(p.faces))
islands = p.split(only_watertight=False)
print('ilhas:', len(islands))
for i, il in enumerate(sorted(islands, key=lambda x: -len(x.faces))[:8]):
    print(f'  ilha{i} tris={len(il.faces):5d} ext={np.round(il.extents, 4).tolist()} '
          f'centro={np.round(il.bounds.mean(axis=0), 4).tolist()}')
