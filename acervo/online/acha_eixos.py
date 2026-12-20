"""Acha eixos de roda em modelo sem nome (tudo `object_N`).

Não olha nome. Olha GEOMETRIA: pega malhas com cara de pneu/aro (duas dimensões
parecidas), agrupa por faixa de Z (eixo dianteiro / traseiro) e devolve os cubos.
Cada grupo pode ser a roda de um lado, as duas rodas do eixo (malha fundida) ou
aro+disco+pinça do mesmo cubo — por isso o centro do grupo é a média e o X vem dos
extremos descontada a largura do pneu.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mede_hubs import ler_gltf, mat_trs, mat_mul, mat_ident, caixa_mundo  # noqa: E402


def pecas(cam):
    j = ler_gltf(cam)
    acess, malhas, nos = j.get('accessors', []), j.get('meshes', []), j.get('nodes', [])
    cena = j.get('scenes', [{}])[j.get('scene', 0)]
    out = []

    def anda(i, pai):
        no = nos[i]
        m = mat_mul(pai, mat_trs(no))
        if 'mesh' in no:
            me = malhas[no['mesh']]
            nome = (me.get('name') or no.get('name') or '').lower()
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
    tot = {}
    for nome, c, v in out:
        a = tot.setdefault(nome, [1e9, -1e9, 1e9, -1e9, 1e9, -1e9, 0])
        a[0] = min(a[0], c[0]); a[1] = max(a[1], c[1])
        a[2] = min(a[2], c[2]); a[3] = max(a[3], c[3])
        a[4] = min(a[4], c[4]); a[5] = max(a[5], c[5])
        a[6] += v
    return tot


def eixos(cam, mostra=False):
    t = pecas(cam)
    corpo = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]
    for a in t.values():
        corpo[0] = min(corpo[0], a[0]); corpo[1] = max(corpo[1], a[1])
        corpo[2] = min(corpo[2], a[2]); corpo[3] = max(corpo[3], a[3])
        corpo[4] = min(corpo[4], a[4]); corpo[5] = max(corpo[5], a[5])
    comp = corpo[5] - corpo[4]
    larg = corpo[1] - corpo[0]

    redondas = []
    for nome, a in t.items():
        dx, dy, dz = a[1] - a[0], a[3] - a[2], a[5] - a[4]
        if dx <= 0 or dy <= 0 or dz <= 0:
            continue
        d = sorted([dx, dy, dz])
        # pneu: as duas maiores iguais (diâmetro), a menor é a largura
        if d[2] <= 0 or abs(d[1] - d[2]) / d[2] > 0.30:
            continue
        # diâmetro entre 8% e 26% do comprimento do carro (0,35 m a 1,15 m num carro de 4,4 m)
        if not (0.08 * comp < d[2] < 0.26 * comp):
            continue
        # roda fica na beirada: |x| grande OU malha fundida larga
        cx = (a[0] + a[1]) / 2
        fundida = dx > 0.5 * larg
        if abs(cx) < 0.15 * larg and not fundida:
            continue
        redondas.append({'nome': nome, 'a': a, 'cx': cx, 'fundida': fundida,
                         'r': d[2] / 2, 'w': d[0]})

    if not redondas:
        return {'erro': 'nada redondo no tamanho de roda', 'comp': round(comp, 3),
                'larg': round(larg, 3), 'malhas': len(t)}

    # agrupa por Z (eixo): metade da frente, metade de trás
    zmeio = (corpo[4] + corpo[5]) / 2
    frente = [p for p in redondas if (p['a'][4] + p['a'][5]) / 2 > zmeio]
    tras = [p for p in redondas if (p['a'][4] + p['a'][5]) / 2 <= zmeio]

    def resumo(grupo):
        if not grupo:
            return None
        z = sum((p['a'][4] + p['a'][5]) / 2 for p in grupo) / len(grupo)
        y = sum((p['a'][2] + p['a'][3]) / 2 for p in grupo) / len(grupo)
        xs = [p['a'][0] for p in grupo] + [p['a'][1] for p in grupo]
        r = max(p['r'] for p in grupo)
        return {'z': round(z, 3), 'y': round(y, 3), 'xmin': round(min(xs), 3),
                'xmax': round(max(xs), 3), 'r': round(r, 3), 'n': len(grupo)}

    if mostra:
        for p in sorted(redondas, key=lambda p: -p['a'][5]):
            print(f"  {p['nome'][:34]:34s} cx={p['cx']:6.3f} z={(p['a'][4]+p['a'][5])/2:6.3f} "
                  f"r={p['r']:5.3f} d=({p['a'][1]-p['a'][0]:5.2f},{p['a'][3]-p['a'][2]:5.2f},{p['a'][5]-p['a'][4]:5.2f}) "
                  f"fundida={p['fundida']}")
    return {'arquivo': os.path.basename(os.path.dirname(cam)) + '/' + os.path.basename(cam),
            'comp': round(comp, 3), 'larg': round(larg, 3),
            'frente': resumo(frente), 'tras': resumo(tras)}


if __name__ == '__main__':
    for cam in sys.argv[1:]:
        print('===', os.path.basename(cam))
        r = eixos(cam, mostra='-v' in sys.argv)
        for k, v in r.items():
            print(f'  {k}: {v}')
