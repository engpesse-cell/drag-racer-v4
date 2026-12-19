
import json, struct, shutil, os
def load(p):
    b = open(p, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20+n])
    return b, j, n
def save(p, b, j, n0):
    jn = json.dumps(j, separators=(',', ':')).encode()
    pad = (4 - len(jn) % 4) % 4
    jn += b' ' * pad
    resto = b[20+n0:]
    out = b[:12] + struct.pack('<I', len(jn)) + b'BIN' if False else None
    # remonta: header (12) + chunk JSON + chunks restantes
    total = 12 + 8 + len(jn) + len(resto)
    out = b'\x67\x6c\x54\x46' + struct.pack('<II', 2, total)
    out += struct.pack('<I', len(jn)) + b'JSON' + jn + resto
    open(p, 'wb').write(out)

alvo = '/var/www/bancada/models/corvette-sem-rodas.glb'
shutil.copy(alvo, alvo + '.bak')
b, j, n0 = load(alvo)
mud = []
for m in j.get('materials', []):
    nome = (m.get('name') or '')
    pbr = m.setdefault('pbrMetallicRoughness', {})
    if nome in ('pickup_glass_int', 'pickup_glass'):
        pbr['baseColorFactor'] = [0.82, 0.86, 0.9, 0.28]
        m['alphaMode'] = 'BLEND'
        m.pop('doubleSided', None)
        m['doubleSided'] = True
        mud.append(nome)
    elif nome == 'glass_invisible':
        pbr['baseColorFactor'] = [1, 1, 1, 0.0]
        m['alphaMode'] = 'BLEND'
        mud.append(nome)
save(alvo, b, j, n0)
print('vidros ajustados:', mud)
b2, j2, _ = load(alvo)
print('check:', [(m['name'], m.get('alphaMode'), (m.get('pbrMetallicRoughness') or {}).get('baseColorFactor')) for m in j2['materials'] if 'glass' in m['name'].lower()])
