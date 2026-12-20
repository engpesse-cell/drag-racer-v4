"""Mede os cubos de roda de um modelo (GLB ou GLTF) sem navegador.

Regra: nada de chute por nome. Acha as malhas candidatas a roda pelo NOME e, se o
nome não ajudar, pela GEOMETRIA (caixa quase redonda em Y/Z e fina no eixo lateral).
Devolve os 4 centros, entre-eixos, bitola e raio do pneu.

Uso: python3 mede_hubs.py <arquivo.glb|.gltf> [--json]
"""
import json
import math
import os
import struct
import sys


def ler_gltf(caminho):
    if caminho.endswith('.glb'):
        d = open(caminho, 'rb').read()
        ln = struct.unpack('<I', d[12:16])[0]
        return json.loads(d[20:20 + ln])
    base = os.path.dirname(os.path.abspath(caminho))
    j = json.load(open(caminho, encoding='utf-8'))
    return j


def mat_ident():
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]


def mat_mul(a, b):
    # column-major como o glTF
    o = [0.0] * 16
    for c in range(4):
        for r in range(4):
            o[c * 4 + r] = sum(a[k * 4 + r] * b[c * 4 + k] for k in range(4))
    return o


def mat_trs(no):
    if 'matrix' in no:
        return list(no['matrix'])
    t = no.get('translation', [0, 0, 0])
    r = no.get('rotation', [0, 0, 0, 1])
    s = no.get('scale', [1, 1, 1])
    x, y, z, w = r
    rm = [
        1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0,
        2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
        2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0,
        0, 0, 0, 1,
    ]
    for c in range(3):
        for r_ in range(3):
            rm[c * 4 + r_] *= s[c]
    rm[12], rm[13], rm[14] = t
    return rm


def aplica(m, p):
    x, y, z = p
    return [
        m[0] * x + m[4] * y + m[8] * z + m[12],
        m[1] * x + m[5] * y + m[9] * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14],
    ]


def caixa_mundo(j, m, acc):
    mn = acc.get('min')
    mx = acc.get('max')
    if not mn or not mx:
        return None
    pts = []
    for i in (mn[0], mx[0]):
        for k in (mn[1], mx[1]):
            for l in (mn[2], mx[2]):
                pts.append(aplica(m, (i, k, l)))
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    zs = [p[2] for p in pts]
    return (min(xs), max(xs), min(ys), max(ys), min(zs), max(zs))


def mede(caminho):
    j = ler_gltf(caminho)
    acess = j.get('accessors', [])
    malhas = j.get('meshes', [])
    nos = j.get('nodes', [])
    cena = j.get('scenes', [{}])[j.get('scene', 0)]
    cand = []

    def anda(idx, pai):
        no = nos[idx]
        m = mat_mul(pai, mat_trs(no))
        if 'mesh' in no:
            me = malhas[no['mesh']]
            nome = (me.get('name') or no.get('name') or '').lower()
            for pr in me.get('primitives', []):
                ai = pr.get('attributes', {}).get('POSITION')
                if ai is None:
                    continue
                caixa = caixa_mundo(j, m, acess[ai])
                if not caixa:
                    continue
                cand.append((nome, caixa, acess[ai].get('count', 0)))
        for f in no.get('children', []):
            anda(f, m)

    for n in cena.get('nodes', []):
        anda(n, mat_ident())

    if not cand:
        return {'erro': 'sem malhas com POSITION'}

    todos = [(c[1][0], c[1][3], c[1][4], c[1][5]) for c in cand]
    xs = [t[0] for t in todos] + [c[1][1] for c in cand]
    ys = [c[1][2] for c in cand] + [c[1][3] for c in cand]
    zs = [c[1][4] for c in cand] + [c[1][5] for c in cand]
    comp = max(zs) - min(zs)
    larg = max(xs) - min(xs)

    def area(c):
        a = c[1]
        return (a[1] - a[0]) * (a[3] - a[2]) * (a[5] - a[4])

    # Candidata a roda: nome de roda/pneu/aro. O centro do cubo é o mesmo para pneu, aro,
    # disco e pinça — então misturar essas peças NÃO estraga o centro, só o raio (que vem
    # do pneu). O que estraga é peça de acabamento: `trim`, `steering`, `hood`, `carpaint`
    # (medido 21/11 no ferrari-full: o `carbon_fibre_trim` caía no centro do carro e
    # virava "roda" traseira direita).
    ACEITA = ('tire', 'tyre', 'pneu', 'wheel', 'rim', 'aro', 'jant', 'banda')
    RECUSA = ('trim', 'steer', 'hood', 'carpaint', 'interior', 'leather', 'seat', 'glass',
              'windshield', 'mirror', 'door', 'plane', 'brake_disc_mount')
    achadas = []
    for nome, a, v in cand:
        dx, dy, dz = a[1] - a[0], a[3] - a[2], a[5] - a[4]
        if dx <= 0 or dy <= 0 or dz <= 0:
            continue
        if any(k in nome for k in RECUSA):
            continue
        porNome = any(k in nome for k in ACEITA)
        ehPneu = any(k in nome for k in ('tire', 'tyre', 'pneu', 'banda'))
        centro = ((a[0] + a[1]) / 2, (a[2] + a[3]) / 2, (a[4] + a[5]) / 2)
        dims = sorted([dx, dy, dz])
        redondo = dims[2] > 0 and abs(dims[1] - dims[2]) / dims[2] < 0.25
        fino = dims[0] < dims[2] * 0.75
        porGeo = redondo and fino and 0.45 < dims[2] < 1.0
        if porNome or porGeo:
            achadas.append({'nome': nome, 'a': a, 'centro': centro, 'dim': (dx, dy, dz),
                            'area': area((nome, a)), 'porNome': porNome, 'pneu': ehPneu, 'verts': v})

    if not achadas:
        return {'erro': 'nenhuma malha de roda', 'malhas': len(cand),
                'comprimento': round(comp, 3), 'largura': round(larg, 3)}

    # Um quadrante por roda: MÉDIA dos centros das peças daquele canto (pneu, aro, disco,
    # pinça giram em volta do mesmo cubo), e o raio vem do PNEU, não do aro.
    q = {}
    for c in achadas:
        k = ('F' if c['centro'][2] >= 0 else 'R') + ('L' if c['centro'][0] >= 0 else 'R')
        q.setdefault(k, []).append(c)

    def arred(v):
        return round(v, 3)

    centros = {}
    raio_por = {}
    for k, lst in q.items():
        n = len(lst)
        centros[k] = [arred(sum(c['centro'][i] for c in lst) / n) for i in range(3)]
        pneus = [c for c in lst if c['pneu']] or lst
        raio_por[k] = arred(max(max(c['a'][3] - c['a'][2], c['a'][5] - c['a'][4]) / 2 for c in pneus))

    faltando = [k for k in ('FL', 'FR', 'RL', 'RR') if k not in q]
    if faltando:
        return {'erro': 'quadrante sem roda: ' + ','.join(faltando),
                'achadas': len(achadas), 'quadrantes': list(q),
                'nomes': sorted({c['nome'] for c in achadas})[:8]}

    ez = (centros['FL'][2] + centros['FR'][2]) / 2 - (centros['RL'][2] + centros['RR'][2]) / 2
    bt = ((centros['FL'][0] + centros['RL'][0]) / 2) - ((centros['FR'][0] + centros['RR'][0]) / 2)
    raio = max(raio_por.values())
    return {
        'arquivo': os.path.basename(caminho),
        'malhas': len(cand),
        'rodasEncontradas': len(achadas),
        'via': 'nome+geometria' if any(c['porNome'] for c in achadas) else 'geometria',
        'nomes': sorted({c['nome'] for c in achadas})[:6],
        'centros': centros,
        'raioPorRoda': raio_por,
        'entreEixos': round(ez, 3),
        'bitola': round(bt, 3),
        'raio': round(raio, 3),
        'comprimento': round(comp, 3),
        'largura': round(larg, 3),
    }


if __name__ == '__main__':
    r = mede(sys.argv[1])
    if '--json' in sys.argv:
        print(json.dumps(r, ensure_ascii=False))
    else:
        for k, v in r.items():
            print(f'{k}: {v}')
