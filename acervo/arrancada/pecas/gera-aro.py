
#!/usr/bin/env python3
"""gera-aro.py — ARO PARAMETRICO com material por peca (sem boolean).
Contrato do jogo: 1 un = 1 m · eixo de giro = Z · face de montagem (cubo) na origem · face externa em +Z.
Estilos: chapa (5 raios largos com ranhura — wagon wheel C5) | fino (5 raios afilados — magnesio)
         | duplo (raios finos em pares — Z06 10 raios)
Uso: gera-aro.py saida.glb --aro 17 --largura 8.5 --et 58 --pcd 120.65 --furos 5 --cubo 70.3 --raios 5 --estilo chapa
"""
import argparse, numpy as np, trimesh
from trimesh.visual.material import PBRMaterial
from trimesh.visual import TextureVisuals


def barra(p0, p1, larg0, larg1, esp, z0, z1):
    """Barra (raio) de p0 a p1 no plano XY; largura varia; espessura esp entre z0 e z1."""
    p0 = np.asarray(p0, float)[:2]; p1 = np.asarray(p1, float)[:2]
    d = p1 - p0; L = float(np.linalg.norm(d))
    if L < 1e-6:
        return None
    u = d / L; n = np.array([-u[1], u[0]])
    vs = []
    for z in (z0, z1):
        vs += [(p0 - n * larg0 / 2).tolist() + [z], (p1 - n * larg1 / 2).tolist() + [z],
               (p1 + n * larg1 / 2).tolist() + [z], (p0 + n * larg0 / 2).tolist() + [z]]
    fs = np.array([[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1],
                   [1, 5, 6], [1, 6, 2], [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0]])
    return trimesh.Trimesh(vertices=np.array(vs, float), faces=fs, process=False)


def anel(r_int, r_ext, z0, z1, sec=96):
    prof = np.array([[r_int, z0], [r_ext, z0], [r_ext, z1], [r_int, z1]], float)
    return trimesh.creation.revolve(prof, sections=sec)


def mat(cor, metal, rough):
    m = trimesh.Trimesh()  # so para pegar a classe
    return PBRMaterial(baseColorFactor=cor, metallicFactor=metal, roughnessFactor=rough)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('saida')
    ap.add_argument('--aro', type=float, required=True)
    ap.add_argument('--largura', type=float, required=True)
    ap.add_argument('--et', type=float, required=True)
    ap.add_argument('--pcd', type=float, default=114.3)
    ap.add_argument('--furos', type=int, default=5)
    ap.add_argument('--cubo', type=float, default=70.0)
    ap.add_argument('--raios', type=int, default=5)
    ap.add_argument('--estilo', default='chapa')
    a = ap.parse_args()

    R = a.aro * 0.0254 / 2.0            # raio do aro
    W = a.largura * 0.0254              # largura entre taloes
    back = W / 2.0 + a.et / 1000.0      # backspace a partir da face
    z_in, z_out = -back, W - back
    rH = a.cubo / 2000.0 * 1.02         # raio do cubo
    esp = 0.024
    z_face = z_out + 0.006

    liga = []; escuro = []; tampa = []

    # barril + labios
    liga.append(anel(R - 0.015, R, z_in, z_out, 96))
    liga.append(anel(R - 0.008, R + 0.014, z_out - 0.018, z_out, 96))
    liga.append(anel(R - 0.008, R + 0.007, z_in, z_in + 0.011, 96))
    # cubo (cilindro achatado) + tampa central
    liga.append(trimesh.creation.cylinder(radius=rH * 1.30, height=0.052, sections=48)
                .apply_translation([0, 0, z_face - 0.019]))
    tampa.append(trimesh.creation.cylinder(radius=rH * 1.00, height=0.016, sections=40)
                 .apply_translation([0, 0, z_face + 0.004]))

    # raios
    N = a.raios
    for i in range(N):
        ang = 2 * np.pi * i / N + np.pi / 2
        u = np.array([np.cos(ang), np.sin(ang)])
        n = np.array([-u[1], u[0]])
        p0 = u * (rH * 1.20)
        p1 = u * (R - 0.004)                       # encosta no aro
        if a.estilo == 'chapa':
            # raio largo = dois filetes com ranhura central (wagon wheel)
            for s in (-1, 1):
                q0 = p0 + n * 0.020 * s; q1 = p1 + n * 0.028 * s
                liga.append(barra(q0, q1, 0.026, 0.032, esp, z_face - esp, z_face))
            # travessa de reforco junto do cubo (fecha o raio na base)
            liga.append(barra(p0 + n * 0.020, p0 - n * 0.020, 0.030, 0.030, esp, z_face - esp, z_face))
            liga.append(barra(p1 * 0.62 + n * 0.024, p1 * 0.62 - n * 0.024, 0.026, 0.026, esp, z_face - esp, z_face))
        elif a.estilo == 'duplo':
            for s in (-1, 1):
                q0 = p0 + n * 0.011 * s; q1 = p1 + n * 0.014 * s
                liga.append(barra(q0, q1, 0.014, 0.021, esp, z_face - esp, z_face))
        else:
            liga.append(barra(p0, p1, 0.028, 0.040, esp, z_face - esp, z_face))

    # furos do PCD (recesso escuro, NAO sobressai)
    rP = a.pcd / 2000.0
    for i in range(a.furos):
        ang = 2 * np.pi * i / a.furos + np.pi / 2 + np.pi / a.furos
        c = np.array([np.cos(ang), np.sin(ang)]) * rP
        escuro.append(trimesh.creation.cylinder(radius=0.0095, height=0.018, sections=20)
                      .apply_translation([c[0], c[1], z_face - 0.011]))

    scene = trimesh.Scene()
    def add(nome, lista, material):
        if not lista:
            return
        m = trimesh.util.concatenate(lista)
        m.visual = TextureVisuals(material=material)
        scene.add_geometry(m, node_name=nome, geom_name=nome)
    add('aro', liga, PBRMaterial(baseColorFactor=[0.72, 0.745, 0.775, 1.0], metallicFactor=0.92, roughnessFactor=0.30))
    add('furos', escuro, PBRMaterial(baseColorFactor=[0.09, 0.09, 0.10, 1.0], metallicFactor=0.30, roughnessFactor=0.55))
    add('tampa', tampa, PBRMaterial(baseColorFactor=[0.80, 0.82, 0.84, 1.0], metallicFactor=0.75, roughnessFactor=0.22))

    scene.export(a.saida)
    tot = sum(len(g.faces) for g in scene.geometry.values())
    print(f'{a.saida}: {tot} faces · aro {a.aro:g}" larg {a.largura:g}" ET{a.et:g} PCD{a.pcd:g} {a.furos}f · '
          f'R={R*1000:.1f} mm W={W*1000:.1f} mm · barril z={z_in*1000:.1f}..{z_out*1000:.1f} mm · face z={z_face*1000:.1f} mm')


if __name__ == '__main__':
    main()
