import json, struct, sys

def ler(path):
    with open(path, 'rb') as f:
        data = f.read()
    magic, ver, tam = struct.unpack('<III', data[:12])
    off = 12
    j = None
    while off < len(data):
        clen, ctype = struct.unpack('<II', data[off:off+8])
        chunk = data[off+8:off+8+clen]
        if ctype == 0x4E4F534A:
            j = json.loads(chunk.decode('utf-8'))
            break
        off += 8 + clen
    tris = 0; verts = 0; meshes = 0; mats = set(); nodes = 0
    acc = j.get('accessors', [])
    for m in j.get('meshes', []):
        meshes += 1
        for p in m.get('primitives', []):
            if 'indices' in p:
                tris += acc[p['indices']]['count'] // 3
            if 'POSITION' in p.get('attributes', {}):
                verts += acc[p['attributes']['POSITION']]['count']
            if 'material' in p:
                mats.add(p['material'])
    nodes = len(j.get('nodes', []))
    imgs = len(j.get('images', []))
    return dict(arquivo=path.split('/')[-1], bytes=len(data), meshes=meshes, tris=tris,
                verts=verts, materiais=len(mats), nodes=nodes, imagens=imgs,
                draco=any('KHR_draco_mesh_compression' in (e or '') for e in j.get('extensionsUsed', [])))

for p in sys.argv[1:]:
    try:
        print(json.dumps(ler(p)))
    except Exception as e:
        print(p, 'ERRO', e)
