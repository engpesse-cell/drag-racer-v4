#!/usr/bin/env python3
"""faz-acabamento.py — acabamentos de loja a partir do ARO REAL extraido do carro.

A malha do aro tem 3 pecas (medido em 21/11):
  aro    = tala/barril + flange externo (o LIP)      -> z -0.132..+0.132
  aro_1  = face (10 raios + anel + cubo), disco chato -> z +0.127..+0.146
  tampa  = tampa central
Pintando a FACE e mantendo o LIP polido sai o par "centro escuro + lip polido"
(estilo CCW Classic / Commemorative), sem gerar malha nova.

uso: faz-acabamento.py <origem.glb> <saida.glb> <acabamento>
acabamentos: prata | polido | preto | grafite | preto_polido | ouro
"""
import sys
import trimesh
from trimesh.visual.material import PBRMaterial

ACAB = {
    #            face/baseColor            face(metal,rough)   lip/baseColor         lip(metal,rough)
    'prata':   ((0.7216, 0.7412, 0.7686), (0.88, 0.34), (0.7216, 0.7412, 0.7686), (0.88, 0.34)),
    'polido':  ((0.86, 0.87, 0.885), (0.96, 0.10), (0.88, 0.89, 0.90), (0.97, 0.07)),
    'preto':   ((0.045, 0.046, 0.050), (0.70, 0.26), (0.045, 0.046, 0.050), (0.70, 0.26)),
    'grafite': ((0.16, 0.165, 0.175), (0.80, 0.30), (0.16, 0.165, 0.175), (0.80, 0.30)),
    'preto_polido': ((0.045, 0.046, 0.050), (0.72, 0.22), (0.88, 0.89, 0.90), (0.97, 0.07)),
    'ouro':    ((0.72, 0.55, 0.24), (0.92, 0.22), (0.88, 0.89, 0.90), (0.97, 0.07)),
}


def mat(nome, cor, metal, rough):
    return PBRMaterial(name=nome, baseColorFactor=[cor[0], cor[1], cor[2], 1.0],
                       metallicFactor=metal, roughnessFactor=rough)


def main():
    if len(sys.argv) < 4:
        print(__doc__)
        return 1
    origem, saida, ac = sys.argv[1], sys.argv[2], sys.argv[3]
    cf, mf, cl, ml = ACAB[ac]
    g = trimesh.load(origem, force='scene', process=False)
    cena = trimesh.Scene()
    for n in g.geometry:
        m = g.geometry[n]
        e_face = (n != 'aro')            # aro = tala/lip ; aro_1 e tampa = face
        if e_face:
            m.visual = trimesh.visual.TextureVisuals(material=mat('face_' + ac, cf, *mf))
        else:
            m.visual = trimesh.visual.TextureVisuals(material=mat('lip_' + ac, cl, *ml))
        cena.add_geometry(m, node_name=n, geom_name=n)
    cena.export(saida)
    b = cena.bounds
    print('ok %s  %s  diam=%.1fmm  larg=%.1fmm' % (
        saida, ac, max(b[1][0] - b[0][0], b[1][1] - b[0][1]) * 1000, (b[1][2] - b[0][2]) * 1000))
    return 0


if __name__ == '__main__':
    sys.exit(main())
