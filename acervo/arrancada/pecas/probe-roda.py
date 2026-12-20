#!/usr/bin/env python3
"""probe-roda.py — acha o no da roda/aro num GLB. Nome primeiro, material depois,
e se nada casar, mostra os maiores nos para eu identificar a mao.
Uso: probe-roda.py <glb> [...]  (manda tudo pro stdout, um bloco por arquivo)"""
import sys, re
import numpy as np
import trimesh

PAT = re.compile(r'wheel|rim|tyre|tire|roda|aro|pneu|nut|centre|center|hub|brake|disk|disc|jant', re.I)


def mats(m):
    out = []
    try:
        v = m.visual
        if hasattr(v, 'material') and v.material is not None:
            n = getattr(v.material, 'name', None)
            if n:
                out.append(n)
        if hasattr(v, 'uv') and getattr(m.visual, 'kind', '') == 'texture':
            out.append('texture')
    except Exception:
        pass
    return out


def main():
    for caminho in sys.argv[1:]:
        sc = trimesh.load(caminho, force='scene')
        W = {}
        for no in sc.graph.nodes_geometry:
            T, g = sc.graph[no]
            m = sc.geometry[g].copy()
            m.apply_transform(T)
            W[no] = m
        tot = sum(len(m.faces) for m in W.values())
        b = sc.bounds
        print(f'\n######## {caminho}')
        print(f'nos {len(W)} | tris {tot} | bbox (m) {np.round(b[1]-b[0],3).tolist()} '
              f'| centro {np.round(b.mean(axis=0),3).tolist()}')
        hits = [(no, m) for no, m in W.items() if PAT.search(no + ' ' + ' '.join(mats(m)))]
        if hits:
            print(f'--- {len(hits)} no(s) com nome/material de roda ---')
            for no, m in sorted(hits, key=lambda x: -len(x[1].faces))[:14]:
                e = m.extents
                print(f'  {no[:44]:44s} tris={len(m.faces):6d} ext={np.round(e,3).tolist()} '
                      f'centro={np.round(m.bounds.mean(axis=0),3).tolist()} '
                      f'mat={",".join(mats(m))[:46]}')
        else:
            print('--- nenhum nome casou; os 12 maiores nos ---')
            for no, m in sorted(W.items(), key=lambda x: -len(x[1].faces))[:12]:
                print(f'  {no[:44]:44s} tris={len(m.faces):6d} ext={np.round(m.extents,3).tolist()} '
                      f'centro={np.round(m.bounds.mean(axis=0),3).tolist()} mat={",".join(mats(m))[:40]}')
        # pistas de escala
        if len(hits) > 1:
            print('--- eixos distintos entre os nos de roda (candidatos a frente/tras) ---')


if __name__ == '__main__':
    main()
