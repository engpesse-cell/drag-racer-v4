import trimesh, json

def dump(p, filt):
    sc = trimesh.load(p, force='scene')
    out = []
    for no in sc.graph.nodes_geometry:
        T, g = sc.graph[no]
        m = sc.geometry[g].copy(); m.apply_transform(T)
        if any(f in no for f in filt):
            out.append({'no': no, 'tris': len(m.faces),
                        'centro': [round(float(x), 3) for x in m.bounds.mean(axis=0)]})
    return out

alvos = [
    ('/var/www/bancada/models/supra/scene.gltf', ['chargespeed_wheel']),
    ('/var/www/bancada/models/impreza/scene.gltf', ['Object_']),
    ('/var/www/bancada/models/hayabusa/scene.gltf', ['rims']),
]
for p, f in alvos:
    print('###', p)
    for r in dump(p, f):
        o = r['centro']
        if 'impreza' in p and not (abs(o[0]) > 0.005 and abs(o[2]) > 0.01):
            continue
        print(' ', json.dumps(r, ensure_ascii=False))
