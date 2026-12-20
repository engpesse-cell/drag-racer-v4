#!/usr/bin/env python3
"""gera-ccw.py — roda estilo CCW Classic para o C5: 5 raios chatos pretos + lip POLIDO profundo.
Sem boolean: aro = perfil revolvido; raios = prismas; cubo = cilindro; furos = discos escuros.
Contrato do jogo: 1 un = 1 m · eixo de giro = Z · cubo na origem · face para +Z.

uso: gera-ccw.py saida.glb --aro 18 --largura 9.5 --et 56 --pcd 120.65 --furos 5 --cubo 70.3
"""
import sys, math
import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial

PRETO = (0.055, 0.058, 0.062)
POLIDO = (0.86, 0.87, 0.885)


def args():
    a = sys.argv[1:]
    o = dict(saida=a[0], aro=18.0, largura=9.5, et=56.0, pcd=120.65, furos=5, cubo=70.3,
             lip=0.062, preto=True)
    i = 1
    while i < len(a):
        k = a[i].lstrip('-')
        v = a[i + 1]
        o[k] = float(v) if k != 'saida' else v
        i += 2
    return o


def mat(nome, cor, metal=0.85, rough=0.32):
    return PBRMaterial(name=nome, baseColorFactor=[cor[0], cor[1], cor[2], 1.0],
                       metallicFactor=metal, roughnessFactor=rough)


def revolve(pts, z0):
    """perfil (r,y) -> malha revolvida. y do perfil = eixo Z final."""
    m = trimesh.creation.revolve(np.array(pts, dtype=float), sections=96)
    # revolve gira em torno de Z no trimesh: confere e translada
    m.apply_translation([0, 0, z0])
    return m


def barra(p0, p1, w0, w1, z0, z1):
    """prisma de p0->p1 (XY), largura w0->w1, de z0 a z1."""
    p0 = np.array(p0, dtype=float)[:2]
    p1 = np.array(p1, dtype=float)[:2]
    d = p1 - p0
    d = d / np.linalg.norm(d)
    n = np.array([-d[1], d[0]])
    V, F = [], []
    for z in (z0, z1):
        V += [(p0 - n * w0 / 2).tolist() + [z], (p1 - n * w1 / 2).tolist() + [z],
              (p1 + n * w1 / 2).tolist() + [z], (p0 + n * w0 / 2).tolist() + [z]]
    F = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6],
         [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2],
         [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0]]
    return trimesh.Trimesh(vertices=np.array(V, dtype=float), faces=np.array(F, dtype=np.int64),
                           process=False)


def main():
    o = args()
    R = o['aro'] * 0.0254 / 2.0                 # raio do aro na borda do pneu
    W = o['largura'] * 0.0254                   # largura de talão a talão
    et = o['et'] / 1000.0
    back = W / 2.0 + et                         # do cubo (z=0) para dentro (-Z)
    z_out = +W / 2.0 - et                       # borda externa da tala (+Z)
    LIP = o['lip']                              # profundidade do lip polido
    z_lip_in = z_out - LIP                      # fundo do lip (onde começa o centro)
    z_face = z_lip_in - 0.020                   # plano dos raios
    hubR = o['cubo'] / 1000.0 / 2.0
    pcdR = o['pcd'] / 1000.0 / 2.0
    n = int(o['furos'])

    pecas = []   # (mesh, material)

    # ---- tala (barrel) + lip polido: perfil revolvido
    bar = [
        (R - 0.016, z_out),          # borda externa arredondada
        (R - 0.004, z_out - 0.006),
        (R, z_out - 0.014),          # topo do lip
        (R, z_lip_in + 0.030),
        (R - 0.010, z_lip_in + 0.014),  # degrau do lip
        (R - 0.010, z_face + 0.004),
        (R - 0.030, z_face),
        (R - 0.030, -back + 0.030),
        (R - 0.010, -back + 0.010),
        (R - 0.010, -back),
    ]
    aro = revolve(bar, 0.0)
    pecas.append((aro, mat('lip_polido', POLIDO, 0.95, 0.10)))

    # ---- 5 raios chatos, do cubo ate o fundo do lip
    for k in range(n):
        t = 2 * math.pi * k / n + math.pi / n
        u = np.array([math.cos(t), math.sin(t)])
        p0 = u * (hubR * 0.92)
        p1 = u * (R - 0.040)
        s = barra(p0, p1, 0.088, 0.066, z_face - 0.030, z_face)
        pecas.append((s, mat('centro_preto', PRETO, 0.75, 0.22)))

    # ---- cubo + furos (discos escuros rebaixados)
    hub = trimesh.creation.cylinder(radius=hubR * 1.06, height=0.052, sections=64)
    hub.apply_translation([0, 0, z_face - 0.014])
    pecas.append((hub, mat('centro_preto', PRETO, 0.75, 0.22)))
    for k in range(n):
        t = 2 * math.pi * k / n
        f = trimesh.creation.cylinder(radius=0.0105, height=0.030, sections=24)
        f.apply_translation([pcdR * math.cos(t), pcdR * math.sin(t), z_face - 0.006])
        pecas.append((f, mat('furo', (0.02, 0.02, 0.02), 0.3, 0.6)))
    cap = trimesh.creation.cylinder(radius=hubR * 0.62, height=0.012, sections=48)
    cap.apply_translation([0, 0, z_face + 0.004])
    pecas.append((cap, mat('tampa', (0.60, 0.61, 0.63), 0.9, 0.25)))

    cena = trimesh.Scene()
    for i, (m, mm) in enumerate(pecas):
        m.visual = trimesh.visual.TextureVisuals(material=mm)
        cena.add_geometry(m, node_name='p%d' % i, geom_name='p%d' % i)
    cena.export(o['saida'])
    b = cena.bounds
    print('ok %s  faces=%d  R=%.1fmm  W=%.1fmm  lip=%.0fmm  z_in=%.1fmm z_out=%.1fmm  bbox=%.3fx%.3fx%.3f' % (
        o['saida'], sum(len(m.faces) for m, _ in pecas), R * 1000, W * 1000, LIP * 1000,
        -back * 1000, z_out * 1000, b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]))


if __name__ == '__main__':
    main()
