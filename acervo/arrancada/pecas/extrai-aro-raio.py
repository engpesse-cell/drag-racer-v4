#!/usr/bin/env python3
"""extrai-aro-raio.py — tira o aro ORIGINAL do GLB do carro, por canto e por raio.

Casos que resolve (todos por geometria, sem IA):
  * no com UMA roda           (--rodas 1)  -> eixo de giro = eixo mais fino
  * no com DUAS rodas (um eixo) (--rodas 2) -> separa pela bitola e fica com um lado
  * no com QUATRO rodas        (--rodas 4)  -> agrupa nas 4 quinas; frente = -Z
  * pneu e aro no mesmo no: o pneu e' a coroa FORA do talao; corta pelo raio.

Nada e' gerado por IA: sai a malha que veio no carro, cortada e normalizada.
Saida: models/aros/<carro>_aro_<pol>_<canto>.glb + <carro>_aros.json (acumula)
Convencao: 1 un = 1 m | giro em Z | cubo na origem | face externa +Z.
"""
import argparse
import json
import os

import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial

RAIZ = '/root/arrancada'
SAIDA = os.path.join(RAIZ, 'models', 'aros')
POLEGADA = 25.4
LIP_MM = 17.0
EIXOS = ['X', 'Y', 'Z']


def carrega(caminho, nos_alvo, fusao):
    sc = trimesh.load(caminho, force='scene')
    W = {}
    for no in sc.graph.nodes_geometry:
        T, g = sc.graph[no]
        m = sc.geometry[g].copy()
        m.apply_transform(T)
        W[no] = m
    if nos_alvo:
        falta = [n for n in nos_alvo if n not in W]
        if falta:
            print(f'  AVISO: no(s) nao achado(s): {falta}')
            raise SystemExit(1)
        W = {n: W[n] for n in nos_alvo}
    if fusao:
        W = {'fusao': trimesh.util.concatenate(list(W.values()))}
    return W


def rotacao_para_z(ax):
    return {
        0: np.array([[0, 0, -1, 0], [0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 0, 1]], float),
        1: np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float),
        2: np.eye(4),
    }[ax]


def agrupa(c, eixos, k):
    """k-means simples nas k quinas do plano `eixos` (semente = quantis)."""
    pa = np.percentile(c[:, eixos[0]], [5, 95])
    if len(eixos) == 2:
        pb = np.percentile(c[:, eixos[1]], [5, 95])
        cent = np.array([[a, b] for a in pa for b in pb], float)
        P = c[:, eixos]
    else:
        cent = pa[:, None].astype(float)
        P = c[:, [eixos[0]]]
    for _ in range(8):
        d = ((P[:, None, :] - cent[None, :, :]) ** 2).sum(axis=2)
        rot = np.argmin(d, axis=1)
        for i in range(len(cent)):
            if (rot == i).any():
                cent[i] = P[rot == i].mean(axis=0)
    return rot, cent


def grupos_de_rodas(todo, rodas, lado):
    ext = todo.extents
    ordem = np.argsort(ext)
    c = todo.triangles_center
    if rodas == 1:
        return {'unico': np.arange(len(todo.faces))}, int(ordem[0])
    if rodas == 2:
        ax_bit = int(ordem[2])
        rot, cent = agrupa(c, [ax_bit], 2)
        ks = [k for k in range(2) if (rot == k).any()]
        if lado > 0:
            k = max(ks, key=lambda k: cent[k][0])
        else:
            k = min(ks, key=lambda k: cent[k][0])
        outro = [k2 for k2 in ks if k2 != k][0]
        return {'unico': np.where(rot == k)[0]}, ax_bit
    # quatro: agrupa nos dois maiores eixos
    a, b = int(ordem[2]), int(ordem[1])
    longi = a if ext[a] >= ext[b] else b
    rot, cent = agrupa(c, [0, 2] if longi in (0, 2) else [0, 1], 4)
    eixos_usados = [0, 2] if longi in (0, 2) else [0, 1]
    eixo_long = eixos_usados.index(longi)
    eixo_lat = 1 - eixo_long
    grupos = {k: np.where(rot == k)[0] for k in range(4)}
    withn = [(k, cent[k]) for k in grupos if len(grupos[k]) > 20]
    withn.sort(key=lambda kv: kv[1][eixo_long])
    frente = [kv for kv in withn[:2] if kv[1][eixo_lat] * lado > 0] or withn[:1]
    tras = [kv for kv in withn[2:] if kv[1][eixo_lat] * lado > 0] or withn[2:3]
    return ({'dianteiro': grupos[frente[0][0]], 'traseiro': grupos[tras[0][0]]},
            None)


def extrai(cfg):
    W = carrega(os.path.join(RAIZ, cfg['glb']), cfg.get('nos'), cfg.get('fusao'))
    todo = list(W.values())[0] if len(W) == 1 else trimesh.util.concatenate(list(W.values()))
    alvo_mm = cfg.get('alvo_mm') or (cfg['aro_pol'] * POLEGADA + 2 * LIP_MM * cfg['aro_pol'] / 20.0)
    r_talao = alvo_mm / 2000.0
    escolhidos, _ = grupos_de_rodas(todo, cfg.get('rodas', 4), cfg.get('lado', 1))
    print(f"{cfg['carro']}: no(s) {len(W)} | {len(todo.faces)} tris | ext {np.round(todo.extents,3).tolist()} "
          f"| rodas no no: {cfg.get('rodas',4)} | alvo {alvo_mm:.1f} mm")

    relas = []
    for canto, idx in escolhidos.items():
        canto = cfg.get('canto') or canto
        if len(idx) < 40:
            print(f'  AVISO: canto {canto} vazio')
            continue
        peca = todo.submesh([idx], append=True)
        ax = int(np.argmin(peca.extents))
        hub = peca.bounds.mean(axis=0)
        d = peca.triangles_center - hub
        lat = [i for i in range(3) if i != ax]
        r = np.sqrt(d[:, lat[0]] ** 2 + d[:, lat[1]] ** 2)
        rmin, rmax = float(r.min()), float(r.max())
        if rmin > 0.45 * rmax:
            print(f'  RECUSA: {canto} e um ANEL (raio {rmin*1000:.0f}..{rmax*1000:.0f} mm, '
                  f'vazio no meio) — este no e pneu, nao tem aro.')
            continue
        # corte SO onde existe um VAZIO radial de verdade entre aro e pneu.
        # Sem vazio, a malha fica inteira: cortar no raio nominal mutilaria o
        # labio do aro (foi o que aconteceu no Supra: 643 faces perdidas).
        corte = rmax * 1.5
        if rmax > r_talao * 1.12:
            hist, bordas = np.histogram(r, bins=120, range=(0.0, rmax))
            centro = (bordas[:-1] + bordas[1:]) / 2
            vazio = (hist == 0)
            melhor, ini = 0.0, None
            i = 0
            while i < len(vazio):
                if vazio[i]:
                    j = i
                    while j + 1 < len(vazio) and vazio[j + 1]:
                        j += 1
                    if centro[i] > 0.5 * rmax and (j - i + 1) > melhor * len(vazio):
                        melhor = (j - i + 1) / len(vazio)
                        ini = i
                    i = j + 1
                else:
                    i += 1
            # so corta se, FORA do vazio, o que sobra for um ANEL FINO (pneu):
            # anel = raio de dentro > 80% do maior raio e poucas faces.
            if ini is not None and melhor > 0.015:
                r_g = float(centro[ini])
                fora_do_vazio = r[r > r_g]
                if len(fora_do_vazio) > 0.15 * len(r) and fora_do_vazio.min() > 0.80 * rmax:
                    corte = r_g
        dentro = np.where(r <= corte * 1.02)[0]
        fora = int(len(r) - len(dentro))
        aro = peca.submesh([dentro], append=True) if len(dentro) else peca
        aro.remove_unreferenced_vertices()
        ax_c = int(np.argmin(aro.extents))
        diam_m = max(aro.extents[i] for i in range(3) if i != ax_c)
        s = (alvo_mm / 1000.0) / diam_m
        aro.apply_translation(-aro.bounds.mean(axis=0))
        M = np.eye(4)
        M[:3, :3] *= s
        aro.apply_transform(M)
        aro.apply_transform(rotacao_para_z(ax_c))
        aro.merge_vertices()
        aro.fix_normals()
        aro.visual = trimesh.visual.TextureVisuals(
            material=PBRMaterial(name='aro_original',
                                 baseColorFactor=list(cfg.get('cor', (0.74, 0.75, 0.78, 1.0))),
                                 metallicFactor=0.90, roughnessFactor=0.32))
        pol = cfg['aro_pol']
        pols = str(int(pol)) if float(pol).is_integer() else str(pol)
        nome = f"{cfg['carro']}_aro_{pols}_{canto}.glb"
        os.makedirs(SAIDA, exist_ok=True)
        dst = os.path.join(SAIDA, nome)
        trimesh.Scene(geometry={'aro': aro}).export(dst, include_normals=True)
        b = aro.bounds
        larg = cfg.get('largura_pneu_mm') or 0
        ser = cfg.get('serie_pneu') or 0
        rela = {
            'arquivo': nome, 'fonte_glb': cfg['glb'], 'nos_origem': sorted(W),
            'canto': canto, 'aro_pol': cfg['aro_pol'], 'eixo_no_modelo': EIXOS[ax_c],
            'rodas_no_no': cfg.get('rodas', 4),
            'diametro_externo_mm': round(float(b[1][1] - b[0][1]) * 1000, 1),
            'largura_mm': round(float(b[1][2] - b[0][2]) * 1000, 1),
            'raio_externo_m': round(float((b[1][1] - b[0][1]) / 2), 4),
            'escala_de_normalizacao': round(float(s), 5),
            'diametro_no_modelo_mm': round(float(diam_m) * 1000, 1),
            'diametro_alvo_mm': round(float(alvo_mm), 1),
            'faces_descartadas_no_talao': fora,
            'pcd_medido_mm': None, 'parafusos': 0,
            'tris': int(len(aro.faces)), 'bytes': os.path.getsize(dst),
            'cubo_no_modelo_m': np.round(hub, 4).tolist(),
            'pneu': {'largura_mm': larg or None, 'serie': ser or None, 'aro_pol': cfg['aro_pol'],
                     'raio_externo_m': round(r_talao + (larg / 1000.0) * (ser / 100.0), 4),
                     'origem': 'paramétrico em código (revolução de perfil) — não vem do GLB'},
            'nota': cfg.get('nota', ''),
            'metodo': 'canto por agrupamento + corte por raio no talão',
        }
        relas.append(rela)
        print('  ' + json.dumps({k: rela[k] for k in ('arquivo', 'tris', 'diametro_externo_mm',
                                                     'largura_mm', 'faces_descartadas_no_talao',
                                                     'escala_de_normalizacao', 'bytes')}, ensure_ascii=False))

    if relas and not cfg.get('so_prova'):
        arq = os.path.join(SAIDA, f"{cfg['carro']}_aros.json")
        velho = []
        if os.path.exists(arq):
            try:
                velho = json.load(open(arq))
            except Exception:
                velho = []
        novos = {r['arquivo'] for r in relas}
        junto = [r for r in velho if r.get('arquivo') not in novos] + relas
        with open(arq, 'w') as f:
            json.dump(junto, f, ensure_ascii=False, indent=1)
        print('  manifesto:', arq, f'({len(junto)} aro(s))')
    return relas


CFG = {
    'audi': dict(glb='models/audi-opt.glb', nos=['Object_5'], rodas=4, aro_pol=15,
                 largura_pneu_mm=205, serie_pneu=60, lado=1,
                 nota='Audi Quattro B2 — 6,5Jx15 ET45, PCD 5x112, Ronal 16 raios finos.'),
    '2jz': dict(glb='models/2jz-opt.glb', nos=['esta80_wheel_chargespeed_esta80_chargespeed_wheel_0'],
                rodas=4, aro_pol=17, largura_pneu_mm=255, serie_pneu=40, lado=1,
                nota='Supra MK4 (2JZ-GTE) — roda Chargespeed 17x8/17x9.5.'),
    'ej22b': dict(glb='models/ej22b-opt.glb', nos=['Object_184'], rodas=1, aro_pol=17,
                  largura_pneu_mm=235, serie_pneu=40, lado=1, canto='dianteiro',
                  nota='Impreza 22B — aro 17" de fábrica (o modelo veio em escala 1:100).'),
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('carro')
    for k in ('glb', 'nos', 'nota', 'canto'):
        ap.add_argument('--' + k)
    ap.add_argument('--aro', type=float, dest='aro_pol')
    ap.add_argument('--larg', type=float, dest='largura_pneu_mm')
    ap.add_argument('--serie', type=float, dest='serie_pneu')
    ap.add_argument('--lado', type=int, default=None)
    ap.add_argument('--rodas', type=int, default=None)
    ap.add_argument('--fusao', action='store_true', default=None)
    ap.add_argument('--so-prova', action='store_true')
    a = ap.parse_args()
    cfg = dict(CFG.get(a.carro, {}))
    cfg['carro'] = a.carro
    for k in ('glb', 'nos', 'aro_pol', 'largura_pneu_mm', 'serie_pneu', 'lado', 'nota',
              'rodas', 'canto', 'fusao'):
        v = getattr(a, k, None)
        if v is not None:
            cfg[k] = v.split(',') if (k == 'nos' and isinstance(v, str)) else v
    if not cfg.get('glb') or not cfg.get('aro_pol'):
        raise SystemExit('informe --glb e --aro')
    cfg['so_prova'] = a.so_prova
    extrai(cfg)


if __name__ == '__main__':
    main()
