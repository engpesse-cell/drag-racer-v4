#!/usr/bin/env python3
"""roda-geo.py — acha roda por GEOMETRIA (nao por nome): para cada no, mede se o
vertice forma disco/cilindro (raio constante em torno de um eixo) e se ha 4 copias
em cantos. Uso: roda-geo.py <glb> [...]"""
import sys
import numpy as np
import trimesh


def redondo(V, eixo):
    """std(r)/mean(r) baixo => os vertices ficam todos no mesmo raio (disco)."""
    P = V - V.mean(axis=0)
    out = []
    for ax in range(3):
        o = [i for i in range(3) if i != ax]
        r = np.linalg.norm(P[:, o], axis=1)
        m = r.mean()
        if m < 1e-9:
            out.append((ax, 9.9, 0.0, 0.0))
            continue
        perfil = np.ptp(P[:, ax])
        out.append((ax, float(r.std() / m), float(m), float(perfil)))
    return out


def main():
    for caminho in sys.argv[1:]:
        sc = trimesh.load(caminho, force='scene')
        print('########', caminho)
        linhas = []
        for nome, g in sc.geometry.items():
            V = np.asarray(g.vertices, dtype=float)
            if len(V) < 40:
                continue
            ext = np.ptp(V, axis=0)
            med = np.sort(ext)
            # roda: duas dimensoes grandes ~iguais e a terceira bem menor
            if not (med[1] > 2.0 * med[0]):
                continue
            best = min(redondo(V, None), key=lambda t: t[1])
            ax, rd, raio, perfil = best
            linhas.append((rd, nome, len(g.faces), ext.tolist(), float(raio),
                           float(perfil), float(V.mean(axis=0)[ax])))
        linhas.sort()
        print(f'  candidatos disco (std/raio < 0.25):')
        for rd, nome, nf, ext, raio, perfil, c in linhas:
            if rd > 0.25:
                continue
            print(f'   rd={rd:.3f} {nome[:44]:44s} f={nf:6d} '
                  f'ext={[round(x,3) for x in ext]} r={raio:.4f} h={perfil:.4f}')
        if not linhas:
            print('   nenhum candidato')


main()
