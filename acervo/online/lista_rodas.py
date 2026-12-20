"""Lista peças de roda de um modelo, com nome e centro do cubo — para eu escolher o filtro
por carro em vez de confiar num heurístico genérico. Só nome de roda/pneu/aro/jante.
"""
import json
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mede_hubs import ler_gltf, mat_trs, mat_mul, mat_ident, caixa_mundo  # noqa: E402

ALVO = ('tire', 'tyre', 'pneu', 'wheel', 'rim', 'aro', 'jant', 'banda')


def lista(caminho):
    j = ler_gltf(caminho)
    acess, malhas, nos = j.get('accessors', []), j.get('meshes', []), j.get('nodes', [])
    cena = j.get('scenes', [{}])[j.get('scene', 0)]
    out = []

    def anda(idx, pai):
        no = nos[idx]
        m = mat_mul(pai, mat_trs(no))
        if 'mesh' in no:
            me = malhas[no['mesh']]
            nome = (me.get('name') or no.get('name') or '').lower()
            if any(k in nome for k in ALVO):
                for pr in me.get('primitives', []):
                    ai = pr.get('attributes', {}).get('POSITION')
                    if ai is None:
                        continue
                    c = caixa_mundo(j, m, acess[ai])
                    if c:
                        out.append((nome, c, acess[ai].get('count', 0)))
        for f in no.get('children', []):
            anda(f, m)

    for n in cena.get('nodes', []):
        anda(n, mat_ident())
    return out


for cam in sys.argv[1:]:
    print('===', os.path.basename(cam))
    itens = lista(cam)
    if not itens:
        print('  (nenhum nome de roda)')
    for nome, c, v in itens:
        cx, cy, cz = [(c[0] + c[1]) / 2, (c[2] + c[3]) / 2, (c[4] + c[5]) / 2]
        dx, dy, dz = c[1] - c[0], c[3] - c[2], c[5] - c[4]
        print(f'  {nome[:46]:46s} c=({cx:7.3f},{cy:6.3f},{cz:7.3f}) d=({dx:5.2f},{dy:5.2f},{dz:5.2f}) v={v}')
