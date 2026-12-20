#!/usr/bin/env python3
"""tira-roda.py — TIRA A RODA QUE JÁ VEM DENTRO DA MALHA DO CARRO.

Ordem do dono (21/11/26, #geral): "pega os carros que já baixamos no jogo e edita a
malha deles pra tirar a roda que já veio no carro... Começa pela ferrari... Tira a
roda e coloca essa".

Medido em 21/11 no `ferrari-opt.glb` (14 malhas, 76 mil tris):
  · a roda NÃO é malha com nome — é uma ILHA solta dentro de malhas grandes
    (ex.: GLTF_3 tem 16.588 tris e contém carroceria + roda traseira direita;
     a roda ali é uma ilha de 764 tris, centro [0,824; 0,364; 1,496]).
  · por isso esconder por nome no jogo não funciona, e cortar uma coluna de
    raio fixo comeria a caixa de roda (para-lama). O corte aqui é por ILHA:
    descarta a ilha inteira cujo centro cai na coluna da roda.

Regras do corte (por roda, eixo X do modelo):
  centro  = centro do cubo medido na malha completa (ferrari-full.glb)
  raio    = 0,375 m (pneu de série mede 0,358 de raio; 17 mm de folga p/ parafuso/tampa)
  meia    = 0,155 m (meia-largura; o aro traseiro mede 0,283 de largura)
  ilha é removida se: centro da ilha cai dentro da coluna E a ilha cabe em 0,85 m
  (isso protege a carroceria: a ilha do corpo tem centro no meio do carro).

Saída: models/<carro>-sem-rodas.glb + models/aros/<carro>_sem_rodas.json
O modelo NÃO é reescalado nem recentrado: as posições do cubo continuam valendo,
é o mesmo quadro onde os aros extraídos foram montados.
"""
import json
import os
import sys

import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial

RAIZ = '/root/arrancada'
MODELOS = os.path.join(RAIZ, 'models')

# centro do cubo medido no ferrari-full.glb (eixo de giro = X; -Z = frente)
# ── MODO NOME (modelo bom: ferrari-full.glb) ────────────────────────────────
# O -full tem a roda em NÓS separados e nomeados (wheel/rim_*/tire*/centre*/nuts*/
# brake*). Aqui não precisa de coluna nem de ilha: apaga o nó e pronto. O dono
# apontou este como o melhor 3D da 458 (o que o laboratório de inércia usa), e o
# -opt/ferrari.glb (14 malhas sem nome) como descartável.
REMOVER_FERRARI = ['wheel', 'wheel_1', 'wheel_2', 'wheel_3',
                   'rim_rr', 'rim_rl', 'rim_fl', 'rim_fr',
                   'tire', 'tire_1', 'tire_2', 'tire_3',
                   'centre', 'centre_1', 'centre_2', 'centre_3',
                   'nuts', 'nuts_1', 'nuts_2', 'nuts_3',
                   'brake', 'brake_1', 'brake_2', 'brake_3']
# ficam: 'brakes' (pinças), body, interior_*, glass, chrome, trim, etc.

CORTES = {
    'ferrari': {
        'fonte': 'ferrari-opt.glb',
        'saida': 'ferrari-sem-rodas.glb',
        'raio': 0.375,
        'meia': 0.155,
        'limite_ilha': 0.85,
        'cubos': {
            'di': [0.950, 0.357, -1.155],
            'de': [-0.950, 0.357, -1.155],
            'ti': [0.950, 0.357, 1.496],
            'te': [-0.950, 0.357, 1.496],
        },
    },
}


def ilhas(g):
    """Ilhas de geometria (malhas que se tocam) — a roda é uma delas."""
    # face_adjacency (não edges_unique): as ilhas aqui são conjuntos de FACES,
    # é isso que o corte precisa descartar.
    comps = trimesh.graph.connected_components(g.face_adjacency, min_len=1)
    return comps


def mede_ilha(g, faces):
    v = g.vertices[g.faces[faces]].reshape(-1, 3)
    b0, b1 = v.min(axis=0), v.max(axis=0)
    return (b0 + b1) / 2.0, (b1 - b0)


def dentro(centro, tam, cubo, raio, meia, limite):
    if max(tam) > limite:
        return False                       # carroceria / peça grande: nunca sai
    dx = abs(centro[0] - cubo[0])
    if dx > meia:
        return False
    d = np.hypot(centro[1] - cubo[1], centro[2] - cubo[2])
    return d <= raio


def corta(nome_carro, escreve=True):
    cfg = CORTES[nome_carro]
    caminho = os.path.join(MODELOS, cfg['fonte'])
    sc = trimesh.load(caminho, force='scene')
    rel = {'carro': nome_carro, 'fonte': cfg['fonte'], 'saida': cfg['saida'],
           'regra': 'ilha inteira cujo centro cai na coluna da roda',
           'raio_m': cfg['raio'], 'meia_largura_m': cfg['meia'],
           'limite_ilha_m': cfg['limite_ilha'], 'cubos': cfg['cubos'], 'malhas': []}
    tris_antes = tris_depois = 0
    removidas = {'di': 0, 'de': 0, 'ti': 0, 'te': 0}
    for nome, g in list(sc.geometry.items()):
        n_antes = len(g.faces)
        tris_antes += n_antes
        comps = ilhas(g)
        manter = np.ones(n_antes, dtype=bool)
        lista = []
        for faces in comps:
            centro, tam = mede_ilha(g, faces)
            canto = None
            for k, cubo in cfg['cubos'].items():
                if dentro(centro, tam, cubo, cfg['raio'], cfg['meia'], cfg['limite_ilha']):
                    canto = k
                    break
            if canto:
                manter[faces] = False
                removidas[canto] += 1
                lista.append({'canto': canto, 'tris': int(len(faces)),
                              'centro': np.round(centro, 4).tolist(),
                              'tam': np.round(tam, 4).tolist()})
        if lista:
            g.update_faces(np.nonzero(manter)[0])
            g.remove_unreferenced_vertices()
            tris_depois += len(g.faces)
            rel['malhas'].append({'malha': nome, 'tris_antes': n_antes,
                                  'tris_depois': int(len(g.faces)),
                                  'ilhas_removidas': lista})
        else:
            tris_depois += len(g.faces)
    rel['tris_antes'] = tris_antes
    rel['tris_depois'] = tris_depois
    rel['tris_removidos'] = tris_antes - tris_depois
    rel['ilhas_por_canto'] = removidas
    sobra = [k for k, v in removidas.items() if v == 0]
    rel['cantos_sem_ilha'] = sobra
    if escreve:
        saida = os.path.join(MODELOS, cfg['saida'])
        sc.export(saida)
        rel['saida_bytes'] = os.path.getsize(saida)
        pasta = os.path.join(MODELOS, 'aros')
        os.makedirs(pasta, exist_ok=True)
        with open(os.path.join(pasta, nome_carro + '_sem_rodas.json'), 'w') as f:
            json.dump(rel, f, ensure_ascii=False, indent=1)
    bb = sc.bounds
    rel['caixa'] = {'min': np.round(bb[0], 4).tolist(), 'max': np.round(bb[1], 4).tolist()}
    print(json.dumps(rel, ensure_ascii=False))
    return rel


def corta_por_nome(chave, fonte, saida, remover):
    """Apaga nós de roda pelo NOME, preservando a matriz de cada nó."""
    caminho = os.path.join(MODELOS, fonte)
    sc = trimesh.load(caminho, force='scene')
    novo = trimesh.Scene()
    rel = {'carro': chave, 'fonte': fonte, 'saida': saida, 'modo': 'por nome',
           'remover': remover, 'removidos': [], 'mantidos': [], 'tris_antes': 0, 'tris_depois': 0}
    for no, geo in sc.geometry.items():
        rel['tris_antes'] += len(geo.faces)
    for no in sc.graph.nodes_geometry:
        T, gname = sc.graph[no]
        g = sc.geometry[gname]
        if gname in remover or no in remover:
            rel['removidos'].append({'no': no, 'malha': gname, 'tris': int(len(g.faces))})
            continue
        novo.add_geometry(g, transform=T, geom_name=gname, node_name=no)
        rel['mantidos'].append(no)
        rel['tris_depois'] += len(g.faces)
    saida_abs = os.path.join(MODELOS, saida)
    novo.export(saida_abs)
    rel['saida_bytes'] = os.path.getsize(saida_abs)
    rel['tris_removidos'] = rel['tris_antes'] - rel['tris_depois']
    rel['caixa'] = {'min': np.round(novo.bounds[0], 4).tolist(),
                    'max': np.round(novo.bounds[1], 4).tolist()}
    pasta = os.path.join(MODELOS, 'aros')
    os.makedirs(pasta, exist_ok=True)
    with open(os.path.join(pasta, chave + '_sem_rodas.json'), 'w') as f:
        json.dump(rel, f, ensure_ascii=False, indent=1)
    print(json.dumps({k: rel[k] for k in ('carro', 'fonte', 'saida', 'tris_antes',
                                          'tris_depois', 'tris_removidos', 'saida_bytes', 'caixa')},
                     ensure_ascii=False))
    return rel


if __name__ == '__main__':
    alvo = sys.argv[1] if len(sys.argv) > 1 else 'ferrari'
    if alvo == 'ferrari-full':
        corta_por_nome('ferrari-full', 'ferrari-full.glb',
                       'ferrari-sem-rodas.glb', REMOVER_FERRARI)
    else:
        corta(alvo)
