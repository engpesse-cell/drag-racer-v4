#!/usr/bin/env python3
"""faz-polido.py — acabamento POLIDO (Commemorative Edition 2004) a partir do aro de fabrica.
Mesma malha (geom real extraida do GLB), so o material muda: metal mais alto, rugosidade baixa.
Uso: faz-polido.py <entrada.glb> <saida.glb>
"""
import sys, json, struct

def load(p):
    b = open(p, 'rb').read(); o = 12; js = None; bins = b''
    while o < len(b):
        ln, ty = struct.unpack('<II', b[o:o+8]); ch = b[o+8:o+8+ln]
        if ty == 0x4E4F534A: js = json.loads(ch.decode('utf-8'))
        elif ty == 0x004E4942: bins = ch
        o += 8 + ln
    return js, bins

def save(p, js, bins):
    s = json.dumps(js, separators=(',', ':')).encode('utf-8'); s += b' ' * (4 - len(s) % 4)
    bb = bins + b'\x00' * (4 - len(bins) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(s) + 8 + len(bb))
    out += struct.pack('<II', len(s), 0x4E4F534A) + s
    out += struct.pack('<II', len(bb), 0x004E4942) + bb
    open(p, 'wb').write(out)

ent, sai = sys.argv[1], sys.argv[2]
js, bins = load(ent)
for m in js.get('materials', []):
    pbr = m.setdefault('pbrMetallicRoughness', {})
    pbr['baseColorFactor'] = [0.86, 0.875, 0.895, 1.0]
    pbr['metallicFactor'] = 0.96
    pbr['roughnessFactor'] = 0.12
    m['name'] = (m.get('name') or 'aro_forjado') + '_polido'
save(sai, js, bins)
print('polido ok:', sai)
