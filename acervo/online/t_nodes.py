import json, struct, sys

path = sys.argv[1]
data = open(path, 'rb').read()
off = 12
j = None
while off < len(data):
    clen, ctype = struct.unpack('<II', data[off:off+8])
    if ctype == 0x4E4F534A:
        j = json.loads(data[off+8:off+8+clen].decode('utf-8'))
        break
    off += 8 + clen

for i, n in enumerate(j.get('nodes', [])):
    nome = n.get('name', '?')
    t = n.get('translation'); r = n.get('rotation'); s = n.get('scale')
    m = n.get('mesh')
    info = []
    if t: info.append('t=' + ','.join(f'{v:.3f}' for v in t))
    if r: info.append('r=' + ','.join(f'{v:.3f}' for v in r))
    if s: info.append('s=' + ','.join(f'{v:.3f}' for v in s))
    print(f'{i:2d} mesh={m} {nome}  ' + ' '.join(info))
