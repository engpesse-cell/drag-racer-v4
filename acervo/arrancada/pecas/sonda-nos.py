#!/usr/bin/env python3
"""sonda-nos.py — inventario de nos/materiais de um GLB, procurando roda/aro/pneu.
Uso: sonda-nos.py <arquivo> [filtro_regex]
"""
import sys, re, json
import numpy as np
import trimesh

caminho = sys.argv[1]
filtro = re.compile(sys.argv[2] if len(sys.argv) > 2 else r'wheel|rim|tyre|tire|roda|aro|pneu|nut|centre|center|brake|hub|disk|disc',
                    re.I)
sc = trimesh.load(caminho, force='scene')
W = {}
for no in sc.graph.nodes_geometry:
    T, g = sc.graph[no]
    m = sc.geometry[g].copy()
    m.apply_transform(T)
    W[no] = m

print(f'arquivo: {caminho}')
print(f'nos: {len(W)}  geometrias: {len(sc.geometry)}  tris total: {sum(len(m.faces) for m in W.values())}')
try:
    b = sc.bounds
    print('bbox cena (m):', np.round(b[1] - b[0], 3).tolist())
except Exception:
    pass
print('--- nos que casam com o filtro ---')
achou = 0
for no, m in W.items():
    mats = []
    try:
        vis = m.visual
        if hasattr(vis, 'material') and vis.material is not None:
            mats = [getattr(vis.material, 'name', '?')]
        elif hasattr(vis, 'uv') and m.visual.kind == 'texture':
            mats = ['texture']
    except Exception:
        pass
    alvo = no + ' ' + ' '.join(str(x) for x in mats)
    if filtro.search(alvo):
        achou += 1
        e = m.extents
        ax = int(np.argmin(e))
        print(f'  {no:46s} tris={len(m.faces):6d}  ext={np.round(e,3).tolist()} eixo={[ "X","Y","Z"][ax]} '
              f'centro={np.round(m.bounds.mean(axis=0),3).tolist()} mat={mats}')
print(f'--- {achou} casaram ---')
if achou == 0:
    print('TODOS OS NOS (para achar o nome real):')
    for no, m in W.items():
        print(f'  {no:46s} tris={len(m.faces):6d} ext={np.round(m.extents,3).tolist()}'
              f' centro={np.round(m.bounds.mean(axis=0),3).tolist()}')
