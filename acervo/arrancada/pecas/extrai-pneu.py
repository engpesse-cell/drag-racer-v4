#!/usr/bin/env python3
"""extrai-pneu.py — TIRA O PNEU ORIGINAL DO CARRO E EXPORTA PNEU SOLTO.

Ordem do dono (21/11/26, #geral): "Você também que criar os pneus separados pra
colocar no aro".

O pneu sai da MESMA malha do carro (nos `tire*` do GLB cheio), na medida de
ficha do pneu (largura/aspecto/aro), com eixo de giro no Z do jogo, centrado no
eixo da roda. O aro e' re-escalado para o MESMO diametro externo (ver
extrai-aro.py --diam-ext), senao o pneu nao assenta no aro.

Uso:
    /root/venv_glb/bin/python pecas/extrai-pneu.py ferrari
    /root/venv_glb/bin/python pecas/extrai-pneu.py --lista
"""
import json
import os
import sys

import numpy as np
import trimesh
from trimesh.exchange import gltf as tg
from trimesh.visual.material import PBRMaterial

RAIZ = '/root/arrancada'
SAIDA = os.path.join(RAIZ, 'models/pneus')
POLEGADA = 25.4

# ------------------------------------------------------------------ fichas
# pneu = largura / aspecto R aro (ficha do carro). diametro externo =
# aro*25.4 + 2*(largura*aspecto/100)  -> mesma conta de rodas.js:medePneu
PNEUS = {
    'ferrari': {
        'glb': 'models/ferrari-full.glb',
        'aro_cor': (0.035, 0.035, 0.038),
        'cantos': {
            'dianteiro': dict(no='tire_2', aro=20, largura=235, aspecto=35),
            'traseiro':  dict(no='tire',   aro=20, largura=295, aspecto=35),
        },
        'nota': 'Ferrari 458 Italia — pneu de fabrica 235/35 R20 diant, 295/35 R20 tras.',
    },
}


def carrega(rel):
    p = rel if os.path.isabs(rel) else os.path.join(RAIZ, rel)
    p = os.path.realpath(p)
    if not os.path.exists(p):
        raise SystemExit(f'nao achei {p}')
    return p


def mundo(scene):
    """Cada no' com a matriz do grafo aplicada (1 un = 1 m, referencial do carro)."""
    W = {}
    for no in scene.graph.nodes_geometry:
        T, g = scene.graph[no]
        m = scene.geometry[g].copy()
        m.apply_transform(T)
        W[no] = m
    return W


def diam_externo_mm(aro, largura, aspecto):
    return aro * POLEGADA + 2.0 * (largura * aspecto / 100.0)


def extrai(caminho, canto, d, nome_saida):
    scene = trimesh.load(caminho, force='scene')
    W = mundo(scene)
    no = d['no']
    if no not in W:
        raise SystemExit(f'no {no} nao existe. Tem: {sorted(k for k in W if "tire" in k)}')
    m = W[no].copy()

    # eixo de giro = eixo de menor... aqui e' o eixo axial (menor extensao radial?
    # nao: o pneu e' um toro; o eixo axial e' o de MENOR extensao) -> detecta
    ext = m.extents
    ax = int(np.argmin(ext))
    rad = [i for i in range(3) if i != ax]
    diam_mesh_mm = max(float(ext[rad[0]]), float(ext[rad[1]])) * 1000.0
    alvo = diam_externo_mm(d['aro'], d['largura'], d['aspecto'])
    s = alvo / diam_mesh_mm

    # centro do eixo da roda (nao do bbox do pneu: usa o centro radial do toro)
    hub = m.bounds.mean(axis=0).copy()
    for r in rad:
        hub[r] = (m.bounds[0][r] + m.bounds[1][r]) / 2.0

    # furo do pneu (raio do talao) — o aro tem de entrar aqui
    cs = m.triangles_center
    c0 = cs[:, rad].mean(axis=0)
    rr = np.hypot(cs[:, rad[0]] - c0[0], cs[:, rad[1]] - c0[1])
    furo_mm = 2.0 * float(np.percentile(rr, 2)) * 1000.0

    Rxyz = {
        0: np.array([[0, 0, -1, 0], [0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 0, 1]], float),
        1: np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float),
        2: np.eye(4),
    }
    m.apply_translation(-hub)
    M = np.eye(4)
    M[:3, :3] *= s
    m.apply_transform(M)
    m.apply_transform(Rxyz[ax])

    cor = PNEUS[os.path.basename(caminho).split('-')[0]]['aro_cor'] if False else (0.035, 0.035, 0.038)
    mat = PBRMaterial(name='pneu', baseColorFactor=[cor[0], cor[1], cor[2], 1.0],
                         metallicFactor=0.0, roughnessFactor=0.92, doubleSided=False)
    m.visual = trimesh.visual.TextureVisuals(material=mat)
    m.apply_scale(1.0)

    os.makedirs(SAIDA, exist_ok=True)
    dst = os.path.join(SAIDA, nome_saida)
    glb = tg.export_glb(trimesh.Scene(geometry={'pneu': m}), include_normals=True)
    with open(dst, 'wb') as f:
        f.write(glb)

    return {
        'arquivo': os.path.relpath(dst, RAIZ),
        'fonte_glb': os.path.relpath(caminho, RAIZ),
        'no_origem': no,
        'canto': canto,
        'pneu': f"{d['largura']}/{d['aspecto']} R{d['aro']}",
        'diametro_externo_mm': round(alvo, 1),
        'diametro_no_modelo_mm': round(diam_mesh_mm, 1),
        'furo_talao_mm': round(furo_mm * s, 1),
        'largura_no_modelo_mm': round(float(ext[ax]) * s * 1000.0, 1),
        'raio_externo_m': round(alvo / 2000.0, 4),
        'escala': round(s, 4),
        'eixo_no_modelo': 'XYZ'[ax],
        'tris': int(len(m.faces)),
        'bytes': len(glb),
        'nota': PNEUS[os.path.basename(caminho).split('-')[0]]['nota'],
    }


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('-')]
    if not args or '--lista' in sys.argv:
        print('carros com pneu:', ', '.join(sorted(PNEUS)))
        return
    carro = args[0]
    if carro not in PNEUS:
        raise SystemExit(f'{carro} nao tem ficha de pneu. Tem: {sorted(PNEUS)}')
    cfg = PNEUS[carro]
    caminho = carrega(cfg['glb'])
    saida = []
    for canto, d in cfg['cantos'].items():
        nome = f"{carro}_pneu_{d['aro']}_{canto}.glb"
        r = extrai(caminho, canto, d, nome)
        saida.append(r)
        print(json.dumps(r, indent=1, ensure_ascii=False))
    man = os.path.join(SAIDA, f'{carro}_pneus.json')
    with open(man, 'w') as f:
        json.dump(saida, f, indent=1, ensure_ascii=False)
    print('manifesto:', man)


if __name__ == '__main__':
    main()
