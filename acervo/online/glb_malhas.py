import json, struct, sys

p = sys.argv[1] if len(sys.argv) > 1 else '/var/www/bancada/models/ferrari-full.glb'
b = open(p, 'rb').read()
assert b[:4] == b'glTF'
off = 12
gltf = None
while off < len(b):
    ln, ty = struct.unpack_from('<II', b, off)
    chunk = b[off + 8:off + 8 + ln]
    if ty == 0x4E4F534A:
        gltf = json.loads(chunk.decode('utf-8'))
        break
    off += 8 + ln + ((4 - ln % 4) % 4)

nodes = gltf['nodes']
meshes = gltf['meshes']
acc = gltf['accessors']

def matmul(a, b):
    r = [0.0] * 16
    for i in range(4):
        for j in range(4):
            r[i * 4 + j] = sum(a[i * 4 + k] * b[k * 4 + j] for k in range(4))
    return r

def trs(n):
    if 'matrix' in n:
        m = n['matrix']
        return [m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9], m[10], m[11], m[12], m[13], m[14], m[15]]
    t = n.get('translation', [0, 0, 0]); s = n.get('scale', [1, 1, 1]); q = n.get('rotation', [0, 0, 0, 1])
    x, y, z, w = q
    R = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 0,
         2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 0,
         2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), 0,
         0, 0, 0, 1]
    for c in range(3):
        for r in range(3):
            R[r * 4 + c] *= s[c]
    R[12], R[13], R[14] = t
    return R

I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
out = []

def walk(i, parent):
    n = nodes[i]
    W = matmul(parent, trs(n))
    if 'mesh' in n:
        mi = n['mesh']
        mn = nodes[i].get('name', '?')
        gmin = [1e9] * 3; gmax = [-1e9] * 3
        for pr in meshes[mi]['primitives']:
            a = acc[pr['attributes']['POSITION']]
            lo, hi = a['min'], a['max']
            for cx in (lo[0], hi[0]):
                for cy in (lo[1], hi[1]):
                    for cz in (lo[2], hi[2]):
                        v = [W[0] * cx + W[4] * cy + W[8] * cz + W[12],
                             W[1] * cx + W[5] * cy + W[9] * cz + W[13],
                             W[2] * cx + W[6] * cy + W[10] * cz + W[14]]
                        for k in range(3):
                            gmin[k] = min(gmin[k], v[k]); gmax[k] = max(gmax[k], v[k])
        cen = [(gmin[k] + gmax[k]) / 2 for k in range(3)]
        out.append((mn, meshes[mi].get('name', ''), gmin, gmax, cen, n.get('translation')))
    for c in n.get('children', []):
        walk(c, W)

for s in gltf['scenes'][gltf.get('scene', 0)]['nodes']:
    walk(s, I)

print(f'{len(out)} malhas com posicao')
print(f'{"nome":22s} {"mesh":18s} {"centro x/y/z (m)":34s} {"y min/max":16s} {"altura":7s}')
for mn, mmn, lo, hi, cen, tr in sorted(out, key=lambda r: r[4][1]):
    alt = hi[1] - lo[1]
    print(f'{mn[:22]:22s} {mmn[:18]:18s} '
          f'{cen[0]:7.3f} {cen[1]:7.3f} {cen[2]:7.3f}   '
          f'{lo[1]:6.3f}/{hi[1]:6.3f}  {alt:6.3f}')
