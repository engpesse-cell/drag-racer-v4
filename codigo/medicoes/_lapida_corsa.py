#!/usr/bin/env python3
"""Lapida a malha do Corsa B HD: normaliza, decima o corpo, separa as 4 rodas com eixo próprio.

Uso: python3 _lapida_corsa.py
Saída: models/sketchfab/corsa-b-gt.glb (GLB com nós roda_di / roda_dd / roda_te / roda_td)
"""
import sys, os, json
import numpy as np
import trimesh

SRC = "/root/arrancada/models/sketchfab/_tri/corsahd/scene.gltf"
SAIDA = "/root/arrancada/models/sketchfab/corsa-b-gt.glb"
ALVO_CORPO = 70_000      # triângulos do corpo depois da decimação
ALVO_RODA = 6_000        # por roda
COMPRIMENTO_REAL = 3.73  # m (Corsa B 3p)

def carrega():
    cena = trimesh.load(SRC, force="scene")
    # nomes de material -> separa rodas
    rodas_idx, corpo_idx = [], []
    geo = cena.geometry
    for nome, g in geo.items():
        mat = getattr(getattr(g, "visual", None), "material", None)
        mname = (getattr(mat, "name", "") or "").lower()
        if any(k in mname for k in ("tire", "rim", "wheel", "pneu", "aro")):
            rodas_idx.append(nome)
        else:
            corpo_idx.append(nome)
    return cena, rodas_idx, corpo_idx

def normaliza(malhas):
    """orienta comprimento em X, escala para o real e assenta em y=0 (conjunto todo)."""
    todos = trimesh.util.concatenate(malhas)
    ext = todos.extents
    eixo = int(np.argmax(ext))
    if eixo == 2:      # comprimento em Z -> gira para X
        R = trimesh.transformations.rotation_matrix(np.radians(90), [0, 1, 0])
    elif eixo == 1:    # comprimento em Y -> deita
        R = trimesh.transformations.rotation_matrix(np.radians(90), [0, 0, 1])
    else:
        R = np.eye(4)
    esc = COMPRIMENTO_REAL / float(max(todos.extents))
    for m in malhas:
        m.apply_transform(R)
    todos = trimesh.util.concatenate(malhas)
    esc = COMPRIMENTO_REAL / float(max(todos.extents))
    for m in malhas:
        m.apply_scale(esc)
    todos = trimesh.util.concatenate(malhas)
    desloc = -todos.bounds[0][1]
    for m in malhas:
        m.apply_translation([0, desloc, 0])
        m.apply_translation([-todos.centroid[0], 0, -todos.centroid[2]])
    return malhas

def separa_rodas(rodas):
    """agrupa as malhas de roda em 4 cantos (x+, x-, z+, z-) e devolve 4 malhas."""
    centros = np.array([m.centroid for m in rodas])
    xs, zs = centros[:, 0], centros[:, 2]
    grupos = {a+b: [] for a in ("d","t") for b in ("i","e")}   # di/de/ti/te
    for m, c in zip(rodas, centros):
        lado = "d" if c[2] >= np.median(zs) else "t"   # eixo Z: frente(d) x trás(t)
        eixo = "i" if c[0] < np.median(xs) else "e"     # eixo X: interno(i) x externo(e)
        grupos[lado + eixo].append(m)
    saida = {}
    for k, ms in grupos.items():
        if ms:
            g = trimesh.util.concatenate(ms)
            # pivô no centro do cubo da roda, no eixo do cubo
            bb = g.bounds
            centro = [(bb[0][0]+bb[1][0])/2, (bb[0][1]+bb[1][1])/2, (bb[0][2]+bb[1][2])/2]
            g.apply_translation([-centro[0], -centro[1], -centro[2]])
            saida[k] = (g, centro)
    return saida

def decima(m, alvo):
    if len(m.faces) <= alvo:
        return m
    return m.simplify_quadric_decimation(face_count=alvo)

if __name__ == "__main__":
    cena, rodas_idx, corpo_idx = carrega()
    print(f"malhas de roda: {len(rodas_idx)} | de carroceria: {len(corpo_idx)}")
    malhas = [cena.geometry[n].copy() for n in cena.geometry]
    nomes = list(cena.geometry)
    normaliza(malhas)
    geo = {n: m for n, m in zip(nomes, malhas)}
    rodas = [geo[n] for n in rodas_idx if n in geo]
    corpo = [geo[n] for n in corpo_idx if n in geo]

    corpo_m = decima(trimesh.util.concatenate(corpo), ALVO_CORPO)
    rodas4 = separa_rodas(rodas)
    rodas4 = {k: (decima(g, ALVO_RODA), c) for k, (g, c) in rodas4.items()}
    total = len(corpo_m.faces) + sum(len(g.faces) for g, _ in rodas4.values())
    print(f"corpo {len(corpo_m.faces)} tri | rodas {[(k, len(g.faces)) for k,(g,_) in rodas4.items()]}")
    print(f"total pós-lapidação: {total} triângulos")

    cena_out = trimesh.Scene()
    cena_out.add_geometry(corpo_m, geom_name="carroceria", node_name="carroceria")
    for k, (g, c) in rodas4.items():
        g.apply_translation([c[0], c[1], c[2]])   # volta ao lugar, mas com pivô no centro
        cena_out.add_geometry(g, geom_name="roda_" + k, node_name="roda_" + k)
    cena_out.export(SAIDA)
    print("exportado:", SAIDA, round(os.path.getsize(SAIDA)/1024), "KB")
