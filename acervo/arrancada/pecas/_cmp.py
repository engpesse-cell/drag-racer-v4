import sys, numpy as np, trimesh
for f in sys.argv[1:]:
    sc = trimesh.load(f, force='scene')
    try:
        b = sc.bounds
    except Exception:
        b = np.array([m.bounds for m in sc.geometry.values()]).reshape(-1, 2, 3)
        b = np.array([b[:, 0].min(0), b[:, 1].max(0)])
    print(f'{f.split("/")[-1]:22s} geoms={len(sc.geometry):3d} bounds_mm={ (b*1000).round(0).tolist() }')
    print(f'{"":22s} size_mm={((b[1]-b[0])*1000).round(0).tolist()} center_mm={(((b[0]+b[1])/2)*1000).round(0).tolist()}')
