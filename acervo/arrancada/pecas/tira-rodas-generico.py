#!/usr/bin/env python3
"""tira-rodas-generico.py — REMOVE as rodas de dentro da malha do carro baixado.

Ordem do dono (21/11/26): "remova as rodas dos modelos baixados" — remover, não
esconder: o triângulo sai do arquivo. Aro e pneu param de existir junto com o
carro e voltam a entrar pelo aro extraído + pneu paramétrico.

Como acha a roda sem nome confiável:
  1. candidatas = ilhas da malha inteira com forma de disco (os dois maiores
     eixos parecidos, o terceiro bem menor) e diâmetro plausível;
  2. hubs = agrupamento das candidatas nas 4 quinas (frente = -Z);
  3. remove toda ilha cujo centro caia dentro do CILINDRO da roda (raio do
     pneu x meia-largura), com teto de tamanho para não comer para-lama.

Saída: models/<carro>-sem-rodas.glb + models/aros/<carro>_sem_rodas.json
"""
import argparse
import json
import os

import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial

RAIZ = '/root/arrancada'
MODELOS = os.path.join(RAIZ, 'models')
AROS = os.path.join(MODELOS, 'aros')

CFG = {
    'audi': dict(glb='audi-opt.glb', saida='audi-sem-rodas.glb', aro_pol=15, raio=0.305, largura=0.195, escala=1.0097),
    '2jz': dict(glb='2jz-opt.glb', saida='2jz-sem-rodas.glb', aro_pol=17, raio=0.33, largura=0.255, escala=0.74),
    'ej22b': dict(glb='ej22b-opt.glb', saida='ej22b-sem-rodas.glb', aro_pol=17, escala_extra=100.0, raio=0.31, largura=0.235, escala=100.26),
    'bmw': dict(glb='bmw-opt.glb', saida='bmw-sem-rodas.glb', aro_pol=17, raio=0.317, largura=0.225, escala=2.6824),
    'hayabusa': dict(glb='hayabusa/scene.gltf', saida='hayabusa-sem-rodas.glb', aro_pol=17, raio=0.311, largura=0.190, escala=1.0093),
    'corsa16': dict(glb='sketchfab/corsa-b-final.glb', saida='corsa16-sem-rodas.glb', aro_pol=14, raio=0.29, largura=0.185, escala=1.0),
    'kart': dict(glb='kart.glb', saida='kart-sem-rodas.glb', aro_pol=5),
    'c10': dict(glb='c10.glb', saida='c10-sem-rodas.glb', aro_pol=15),
}


def ilhas(m):
    comp = m.split(only_watertight=False)
    return [c for c in comp if len(c.faces) > 0]


def forma_de_disco(m, diam_min, diam_max):
    e = np.sort(m.extents)
    if e[0] <= 0 or e[2] < diam_min or e[2] > diam_max:
        return False
    razao = e[1] / e[2]                    # os dois maiores têm de ser parecidos
    fino = e[0] / e[2]                     # o menor tem de ser bem menor
    return razao > 0.80 and fino < 0.75


def acha_hubs(ilhas_disco, eixo_fino, tol=0.25):
    """agrupa as candidatas em até 4 quinas pelo centro (nas 2 dimensões não finas)."""
    lat = [i for i in range(3)]
    del lat[eixo_fino]
    centros = np.array([i.bounds.mean(axis=0) for i in ilhas_disco])
    grupos = []
    for k in range(len(ilhas_disco)):
        c = centros[k]
        for g in grupos:
            if np.linalg.norm(c - g['centro']) < tol:
                g['idx'].append(k)
                g['centro'] = centros[g['idx']].mean(axis=0)
                break
        else:
            grupos.append({'centro': c.copy(), 'idx': [k]})
    return centros, grupos, lat


def roda(carro, escreve=True, tol=None):
    cfg = CFG[carro]
    cam = os.path.join(MODELOS, cfg['glb'])
    sc = trimesh.load(cam, force='scene')
    pecas, nomes = [], []
    for no in sc.graph.nodes_geometry:
        T, g = sc.graph[no]
        m = sc.geometry[g].copy()
        m.apply_transform(T)
        pecas.append(m)
        nomes.append(no)
    corpo = trimesh.util.concatenate(pecas)
    print(f'{carro}: {cfg["glb"]} | {len(pecas)} malhas | {len(corpo.faces)} tris | '
          f'bbox {np.round(corpo.extents,3).tolist()}')

    # eixo fino do carro = lateral (X no nosso caso): menor extensão das 4 quinas rodas
    ilhas_todas = []
    for i, p in enumerate(pecas):
        for j, c in enumerate(ilhas(p)):
            ilhas_todas.append((i, j, c))
    if tol is None:
        tol = 0.06 * float(np.max(corpo.extents))   # tol tem de acompanhar a escala
    diam = 0.75 * max(corpo.extents) if max(corpo.extents) < 10 else 0.75
    # diâmetro de pneu plausível: a partir do aro declarado + flanco
    r_aro = (cfg['aro_pol'] * 25.4 + 34 * cfg['aro_pol'] / 20) / 2000.0
    d_min, d_max = 2 * r_aro * 0.85, 2 * r_aro * 1.90
    if cfg.get('escala_extra'):
        d_min /= cfg['escala_extra']
        d_max /= cfg['escala_extra']
        r_aro /= cfg['escala_extra']

    cand = [(i, j, c) for (i, j, c) in ilhas_todas if forma_de_disco(c, d_min, d_max)]
    print(f'  ilhas: {len(ilhas_todas)} | com forma de disco de roda: {len(cand)}')
    if not cand:
        print('  NADA a remover por forma — reporto sem-rodas impossível (não invento).')
        return None

    # eixo fino = eixo que a maioria das candidatas tem como menor extensão
    finos = [int(np.argmin(c.extents)) for _, _, c in cand]
    eixo_fino = max(set(finos), key=finos.count)
    centros, grupos, lat = acha_hubs([c for _, _, c in cand], eixo_fino, tol)
    print(f'  eixo fino (lateral) = {"XYZ"[eixo_fino]} | grupos de hub: {len(grupos)}')

    # raio e meia-largura medidos nas candidatas de cada hub
    cilindros = []
    for g in grupos:
        cs = [cand[k][2] for k in g['idx']]
        if sum(len(c.faces) for c in cs) < 200:
            continue
        # raio e largura vem da FICHA do carro (dado real), nao do que a ilha
        # candidata mediu: ilha fina do talão dava meia=0,005 e nao comia roda.
        raio_med = max(max(c.extents[j] for j in range(3) if j != eixo_fino) for c in cs) / 2
        meia_med = max(c.extents[eixo_fino] for c in cs) / 2
        esc = cfg.get('escala', 1.0)
        raio = raio_med * 1.03          # medido manda: o cfg comia para-lama
        meia = max(meia_med, cfg['largura'] / 2.0 / esc)
        centro3 = np.array(g['centro'], dtype=float).copy()   # ja vem 3D do cluster
        cilindros.append({'centro': centro3, 'raio': raio, 'meia': meia,
                          'ilhas': len(cs), 'tris': sum(len(c.faces) for c in cs)})
    if len(cilindros) < 2:
        print('  menos de 2 hubs — não removo nada (evita comer carroceria).')
        return None
    for c in cilindros:
        print(f'   hub {np.round(c["centro"],3).tolist()} raio={c["raio"]:.3f} '
              f'meia={c["meia"]:.3f} ilhas={c["ilhas"]} tris={c["tris"]}')

    # remove: ilha inteira cujo centro cai no cilindro e não é maior que o dobro do pneu
    saiu, removidas = 0, []
    cenas = {}
    for i, p in enumerate(pecas):
        # componentes por FACE (nao submesh): assim eu guardo o material/UV originais
        adj = p.face_adjacency
        comps = trimesh.graph.connected_components(adj, nodes=np.arange(len(p.faces)),
                                                   min_len=1)
        manter = []
        for comp in comps:
            comp = np.asarray(comp, dtype=int)
            cen = p.triangles_center[comp].mean(axis=0)
            ext = np.ptp(np.asarray(p.vertices)[np.asarray(p.faces)[comp].ravel()], axis=0)
            alvo = None
            for cil in cilindros:
                d = cen - cil['centro']
                d[eixo_fino] = 0
                if np.linalg.norm(d) <= cil['raio'] * 1.02 and \
                        abs(cen[eixo_fino] - cil['centro'][eixo_fino]) <= cil['meia'] * 1.6:
                    alvo = cil
                    break
            if alvo is not None and max(ext) <= alvo['raio'] * 2.15:
                saiu += len(comp)
                removidas.append({'malha': nomes[i], 'tris': int(len(comp)),
                                  'centro': np.round(cen, 3).tolist()})
            else:
                manter.append(comp)
        if not manter:
            continue
        # UM submesh por malha original: material/UV preservados e 1 draw call
        idx = np.concatenate(manter)
        partes = p.submesh([idx], append=False)
        for k, novo in enumerate(partes):
            if novo is not None and len(novo.faces):
                cenas[f'{nomes[i]}__{i}_{k}'] = novo
    resto = trimesh.util.concatenate([cenas[k] for k in cenas]) if cenas else None
    tris_resto = int(len(resto.faces)) if resto is not None else 0
    print(f'  removido: {len(removidas)} ilha(s) / {saiu} tris | fica {tris_resto} tris')

    rela = {'carro': carro, 'fonte_glb': cfg['glb'], 'saida': cfg['saida'],
            'tris_antes': int(len(corpo.faces)), 'tris_depois': tris_resto,
            'tris_removidos': int(saiu), 'ilhas_removidas': removidas,
            'cilindros': [{'centro': np.round(c['centro'], 4).tolist(),
                           'raio': round(c['raio'], 4), 'meia': round(c['meia'], 4)}
                          for c in cilindros],
            'metodo': 'ilha inteira dentro do cilindro da roda (removida, não escondida); '
                      'material e UV originais preservados'}
    if escreve and saiu > 0:
        dst = os.path.join(MODELOS, cfg['saida'])
        trimesh.Scene(geometry=cenas).export(dst, include_normals=True)
        rela['bytes'] = os.path.getsize(dst)
        os.makedirs(AROS, exist_ok=True)
        with open(os.path.join(AROS, f'{carro}_sem_rodas.json'), 'w') as f:
            json.dump(rela, f, ensure_ascii=False, indent=1)
        print('  gravado:', dst, rela['bytes'], 'bytes')
    return rela


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('carros', nargs='+')
    ap.add_argument('--tol', type=float, default=None)
    ap.add_argument('--so-prova', action='store_true')
    a = ap.parse_args()
    for c in a.carros:
        print('=' * 70)
        roda(c, escreve=not a.so_prova, tol=a.tol)
        print()
