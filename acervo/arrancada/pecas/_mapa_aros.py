import re, glob, os, numpy as np, trimesh
PAT = re.compile(r'rim|wheel|tire|tyre|aro|roda|pneu|jant', re.I)
EXTRA = ['drag-racer.glb', 'race.glb', 'race-future.glb', 'hatchback-sports.glb',
         'sedan-sports.glb', 'suv-luxury.glb']
for f in sorted(glob.glob('/var/www/bancada/models/*.glb')) + [os.path.join('/var/www/bancada/models', e) for e in EXTRA]:
    if not os.path.exists(f):
        continue
    try:
        sc = trimesh.load(f, force='scene')
    except Exception as e:
        print(f'{os.path.basename(f):24s} ERRO {e}')
        continue
    nomes = []
    for no in sc.graph.nodes_geometry:
        T, g = sc.graph[no]
        m = sc.geometry[g].copy()
        m.apply_transform(T)
        if PAT.search(no or ''):
            e = (m.extents * 1000).round(0).astype(int)
            nomes.append((no, int(len(m.faces)), tuple(e)))
    rim = [n for n in nomes if re.search(r'rim|aro|roda|jant', n[0], re.I)]
    tir = [n for n in nomes if re.search(r'tire|tyre|pneu', n[0], re.I)]
    wh  = [n for n in nomes if re.search(r'wheel', n[0], re.I)]
    tag = 'EXTRAIVEL' if rim else ('so-pneu' if tir or wh else 'SEM-RODA-ISOLADA')
    print(f'{os.path.basename(f):24s} {tag:16s} rim={len(rim):2d} tire={len(tir):2d} wheel={len(wh):2d}')
    if rim:
        for n in rim[:6]:
            print(f'      {n[0][:42]:44s} tris={n[1]:6d} mm={n[2]}')
