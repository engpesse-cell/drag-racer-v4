#!/usr/bin/env python3
"""extrai-aro-quad.py — tira o aro de um no FUSO (4 rodas na mesma malha) e exporta por canto.

Serve para os GLB em que a roda existe mas nao tem no separado (audi, 2jz, ej22b, corsa...).
Nao inventa desenho: corta a geometria que ja veio no carro, por quadrante em torno do centro
da propria malha de roda, e normaliza o diametro externo para o aro de fabrica.

Convencao de saida (a mesma de rodas.js e do extrai-aro.py):
  1 unidade = 1 metro | eixo de giro = Z | centro do cubo na origem | face externa em +Z

Uso:
  extrai-aro-quad.py audi 15 --nos Object_5 --glb models/audi-opt.glb
  extrai-aro-quad.py audi 15 --nos Object_5 --glb models/audi-opt.glb --so-prova
"""
import argparse
import json
import os
import sys

import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial

RAIZ = '/root/arrancada'
SAIDA = os.path.join(RAIZ, 'models', 'aros')
POLEGADA = 25.4
LIP_MM = 17.0
NOMES_EIXO = ['X', 'Y', 'Z']


def carrega_mundo(caminho):
    sc = trimesh.load(caminho, force='scene')
    out = {}
    for no in sc.graph.nodes_geometry:
        T, g = sc.graph[no]
        m = sc.geometry[g].copy()
        m.apply_transform(T)
        out[no] = m
    return out


def eixo_de_giro(m):
    """Eixo fino = eixo de giro do aro. Diametro = maior extensao radial."""
    e = m.extents
    ax = int(np.argmin(e))
    rad = [i for i in range(3) if i != ax]
    return ax, max(e[rad[0]], e[rad[1]])


def corta_quad(m, lat, meio, quad):
    """Recorta a malha por FACE no quadrante pedido (quad = sinal por eixo lateral)."""
    c = m.triangles_center
    mask = np.ones(len(c), dtype=bool)
    for eixo, sinal in zip(lat, quad):
        mask &= (c[:, eixo] > meio[eixo]) if sinal > 0 else (c[:, eixo] < meio[eixo])
    if not mask.any():
        return None
    p = m.submesh([np.where(mask)[0]], append=True)
    if len(p.faces) == 0:
        return None
    p.remove_unreferenced_vertices()
    return p


def roda(cfg):
    W = carrega_mundo(os.path.join(RAIZ, cfg['glb']))
    nos = cfg['nos']
    falta = [n for n in nos if n not in W]
    if falta:
        raise SystemExit(f'no(s) {falta} nao existe(m). Tem: {sorted(W)[:30]}')
    pecas = [W[n] for n in nos]
    ax, diam_mm = eixo_de_giro(pecas[0])
    e = np.array([p.bounds for p in pecas])
    lo, hi = e[:, 0, :].min(axis=0), e[:, 1, :].max(axis=0)
    meio = (lo + hi) / 2.0
    lat = [i for i in range(3) if i != ax]

    lip = LIP_MM * cfg['aro_pol'] / 20.0
    alvo_mm = cfg.get('alvo_mm') or (cfg['aro_pol'] * POLEGADA + 2 * lip)

    Rxyz = {
        0: np.array([[0, 0, -1, 0], [0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 0, 1]], float),
        1: np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float),
        2: np.eye(4),
    }
    R = Rxyz[ax]
    if cfg.get('inverter'):
        R = np.array([[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, -1, 0], [0, 0, 0, 1]], float) @ R

    relas = []
    for canto, quad in cfg['cantos'].items():
        partes = []
        for m in pecas:
            p = corta_quad(m, lat, meio, quad)
            if p is not None:
                partes.append(p)
        if not partes:
            print(f'  AVISO: canto {canto} vazio')
            continue
        # junta as partes do canto e mede
        m = trimesh.util.concatenate(partes) if len(partes) > 1 else partes[0]
        ax_c, diam_c = eixo_de_giro(m)          # diam_c em METROS, ax_c = eixo fino DESTE canto
        hub = m.bounds.mean(axis=0).copy()
        s = (alvo_mm / 1000.0) / diam_c          # alvo_mm em mm -> metros antes de dividir
        R = Rxyz[ax_c]                           # rotacao pelo eixo do canto, nao pelo do no fuso
        if cfg.get('inverter'):
            R = np.array([[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, -1, 0], [0, 0, 0, 1]], float) @ R
        m.apply_translation(-hub)
        M = np.eye(4)
        M[:3, :3] *= s
        m.apply_transform(M)
        m.apply_transform(R)
        m.merge_vertices()
        m.fix_normals()
        mat = PBRMaterial(name='aro_forjado', baseColorFactor=list(cfg.get('aro_cor', (0.72, 0.74, 0.77, 1.0))),
                          metallicFactor=0.92, roughnessFactor=0.30)
        m.visual = trimesh.visual.TextureVisuals(material=mat)
        nome = f"{cfg['carro']}_aro_{cfg['aro_pol']}_{canto}.glb"
        os.makedirs(SAIDA, exist_ok=True)
        dst = os.path.join(SAIDA, nome)
        trimesh.Scene(geometry={'aro': m}).export(dst, include_normals=True)
        b = m.bounds
        rela = {
            'arquivo': nome,
            'fonte_glb': cfg['glb'],
            'nos_origem': nos,
            'canto': canto,
            'aro_pol': cfg['aro_pol'],
            'eixo_no_modelo': NOMES_EIXO[ax_c],
            'diametro_externo_mm': round(float(b[1][1] - b[0][1]) * 1000, 1),
            'largura_mm': round(float(b[1][2] - b[0][2]) * 1000, 1),
            'raio_externo_m': round(float((b[1][1] - b[0][1]) / 2), 4),
            'escala_de_normalizacao': round(float(s), 4),
            'diametro_no_modelo_mm': round(float(diam_c) * 1000, 1),
            'diametro_alvo_mm': round(float(alvo_mm), 1),
            'pcd_medido_mm': None,
            'parafusos': 0,
            'tris': int(len(m.faces)),
            'bytes': os.path.getsize(dst),
            'quadrante': {'eixos': [NOMES_EIXO[i] for i in lat], 'sinais': list(quad),
                          'cubo_no_modelo_m': np.round(hub, 4).tolist()},
            'nota': cfg['nota'],
            'metodo': 'corte por quadrante em no FUSO (4 rodas na mesma malha)',
        }
        relas.append(rela)
        print(json.dumps(rela, ensure_ascii=False))

    if relas and not cfg.get('so_prova'):
        arq = os.path.join(SAIDA, f"{cfg['carro']}_aros.json")
        with open(arq, 'w') as f:
            json.dump(relas, f, ensure_ascii=False, indent=1)
        print('manifesto:', arq, f'({len(relas)} cantos)')
    return relas


CFG = {
    'audi': {
        'carro': 'audi',
        'glb': 'models/audi-opt.glb',
        'nos': ['Object_5'],
        'aro_pol': 15,
        'aro_cor': (0.72, 0.73, 0.75),
        'nota': 'Audi Quattro B2 — aro de fabrica 6,5Jx15 ET45 PCD 5x112, Ronal 16 raios finos. '
                'Roda do modelo vem FUNDIDA num no so (material Vehicle_Exterior_mm_wheel); '
                'o pneu do modelo e outro no (Vehicle_Exterior_mm_tyre) e ficou de fora.',
        'cantos': {'dianteiro': (1, -1), 'traseiro': (1, 1)},
    },
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('carro')
    ap.add_argument('aro_pol', type=float, nargs='?')
    ap.add_argument('--nos', help='no(s) separados por virgula')
    ap.add_argument('--glb')
    ap.add_argument('--nota')
    ap.add_argument('--so-prova', action='store_true')
    a = ap.parse_args()
    if a.carro in CFG:
        cfg = dict(CFG[a.carro])
    else:
        if not (a.nos and a.glb and a.aro_pol):
            raise SystemExit(f'{a.carro} nao esta em CFG: informe --nos, --glb e aro_pol')
        cfg = {'carro': a.carro, 'glb': a.glb, 'nos': a.nos.split(','),
               'aro_pol': a.aro_pol, 'nota': a.nota or 'extraido por quadrante',
               'cantos': {'dianteiro': (-1, -1), 'traseiro': (1, 1)}}
    cfg['so_prova'] = a.so_prova
    roda(cfg)


if __name__ == '__main__':
    main()
