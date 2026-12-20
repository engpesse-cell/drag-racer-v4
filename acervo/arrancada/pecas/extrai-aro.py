#!/usr/bin/env python3
"""extrai-aro.py — TIRA O ARO ORIGINAL DE CARRO DO GLB E EXPORTA ARO SOLTO.

Ordem do dono (21/11/26, #geral): "pegar os aros originais e fazer o 3d... comece pela roda da Ferrari".

O aro NAO e gerado nem inventado: e a MESMA malha que veio no modelo do carro
(full.glb / -opt.glb). Aqui ele e separado do corpo, do pneu e do freio, medido em
metros, normalizado para o diametro externo REAL do aro de fabrica, e exportado
como GLB proprio.

Convencao de saida (a mesma do rodas.js):
  1 unidade = 1 metro | eixo de giro = Z | centro do cubo na origem | face externa em +Z

Recursos:
  - eixo de giro detectado no modelo (X, Y ou Z) e convertido para Z;
  - nos que trazem os 4 cantos fundidos (agrupados por material) sao separados
    por ilha + quadrante (`cluster`: 4);
  - PCD medido nos proprios parafusos (ilhas);
  - diametro normalizado para aro de fabrica (aroPol*25,4 + 2*lip).

Uso:
  /root/venv_glb/bin/python extrai-aro.py ferrari
  /root/venv_glb/bin/python extrai-aro.py --lista
  /root/venv_glb/bin/python extrai-aro.py --todos
"""
import sys, os, json, argparse
import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial

RAIZ = '/root/arrancada'
SAIDA = os.path.join(RAIZ, 'models', 'aros')

POLEGADA = 25.4
LIP_MM = 17.0          # largura radial do flange externo (aro de 20"); escala com o aro


def carrega(caminho):
    return trimesh.load(caminho, force='scene')


def mundo(scene):
    """{nome_do_no: malha_no_mundo} — aplica a transformacao do grafo."""
    out = {}
    for no in scene.graph.nodes_geometry:
        T, g = scene.graph[no]
        m = scene.geometry[g].copy()
        m.apply_transform(T)
        out[no] = m
    return out


def eixo_de_giro(malhas):
    """Eixo de giro = eixo de MENOR extensao do conjunto (o aro e um disco).
    O diametro e o MAIOR dos dois eixos radiais (nao o eixo axial)."""
    b = np.array([m.bounds for m in malhas])
    ext = b[:, 1, :].max(axis=0) - b[:, 0, :].min(axis=0)
    ax = int(np.argmin(ext))
    rad = [i for i in range(3) if i != ax]
    diam_mm = max(float(ext[rad[0]]), float(ext[rad[1]])) * 1000.0
    return ax, diam_mm


def ilhas(malha):
    try:
        p = malha.split(only_watertight=False)
        return [m for m in p if len(m.vertices) > 8]
    except Exception:
        return [malha]


def separa_cantos(malha, info, quad):
    """Nos com os 4 cantos fundidos: corta por FACE, no quadrante pedido.

    info = (eixos_laterais, ponto_medio) | quad = (+1/-1) por eixo lateral.
    Nao depende de ilha/shell: funciona com malha soldada.
    """
    lat, meio = info
    if quad is None:
        return malha
    c = malha.triangles_center
    mask = np.ones(len(c), dtype=bool)
    for eixo, sinal in zip(lat, quad):
        mask &= (c[:, eixo] > meio[eixo]) if sinal > 0 else (c[:, eixo] < meio[eixo])
    if not mask.any():
        return None
    return malha.submesh([np.where(mask)[0]], append=True)


def pcd_dos_parafusos(malha):
    """PCD medido nos parafusos: centro de cada ilha -> raio medio -> diametro."""
    ps = ilhas(malha)
    if len(ps) < 3:
        return None, len(ps)
    cs = np.array([p.bounds.mean(axis=0) for p in ps])
    ext = cs.max(axis=0) - cs.min(axis=0)
    ax = int(np.argmin(ext))
    rad = [i for i in range(3) if i != ax]
    c0 = cs[:, rad].mean(axis=0)
    r = np.hypot(cs[:, rad[0]] - c0[0], cs[:, rad[1]] - c0[1])
    return 2 * float(np.mean(r)), len(ps)


def extrai(caminho, canto, spec, nome_saida, aro_pol, nota, material_aro=None,
           inverter=False, tampa_cor=(0.972, 0.80, 0.0), alvo_mm_forcado=None):
    scene = carrega(caminho)
    W = mundo(scene)
    nomes = [n for n, p, k in spec]
    falta = [n for n in nomes if n not in W]
    if falta:
        raise SystemExit(f'no(s) {falta} nao existe(m) em {caminho}. Tem: {sorted(W)[:25]}')

    # planos de corte dos 4 cantos, se algum no vem com os 4 fundidos
    info = None
    if any(k is not None for n, p, k in spec):
        barril = [W[n] for n, p, k in spec if p == 'aro']
        b = np.array([m.bounds for m in barril])
        lo, hi = b[:, 0, :].min(axis=0), b[:, 1, :].max(axis=0)
        meio = (lo + hi) / 2
        ext = hi - lo
        ax4 = int(np.argmin(ext))                       # eixo de giro = eixo fino
        lat = [i for i in range(3) if i != ax4]         # os dois eixos laterais
        info = (lat, meio)

    pecas = {}
    for no, papel, k in spec:
        m = W[no] if k is None else separa_cantos(W[no], info, k)
        if m is None:
            print(f'  AVISO: canto {k} vazio em "{no}"')
            continue
        pecas.setdefault(papel, []).append(m)

    # eixo de giro e centro do cubo
    ax, diam_ext_mm = eixo_de_giro(pecas['aro'])
    if 'tampa' in pecas:
        hub = pecas['tampa'][0].bounds.mean(axis=0).copy()
    else:
        hub = pecas['aro'][0].bounds.mean(axis=0).copy()
    hub[ax] = pecas['aro'][0].bounds.mean(axis=0)[ax]

    lip = LIP_MM * aro_pol / 20.0
    alvo_mm = aro_pol * POLEGADA + 2 * lip
    if alvo_mm_forcado:      # casa o diametro externo com o pneu medido (bead)
        alvo_mm = float(alvo_mm_forcado)
    s = alvo_mm / diam_ext_mm

    # rotacao: eixo do modelo -> Z do jogo, face externa em +Z
    Rxyz = {
        0: np.array([[0, 0, -1, 0], [0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 0, 1]], float),   # X -> Z
        1: np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float),   # Y -> Z
        2: np.eye(4),
    }
    R = Rxyz[ax]
    if inverter:
        # a face externa do aro aponta para -Z do modelo: gira 180 graus em Y
        R = np.array([[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, -1, 0], [0, 0, 0, 1]], float) @ R

    geoms, i = {}, 0
    for papel, ms in pecas.items():
        for m in ms:
            m = m.copy()
            m.apply_translation(-hub)
            M = np.eye(4)
            M[:3, :3] *= s
            m.apply_transform(M)
            m.apply_transform(R)
            k = papel if papel not in geoms else f'{papel}_{i}'
            i += 1
            geoms[k] = m

    # material: o GLB do carro vem com metal chapado; aqui sai PBR de aro de verdade
    for k, m in geoms.items():
        if k.startswith('aro'):
            c = material_aro or [0.72, 0.74, 0.77, 1.0]
            mat = PBRMaterial(name='aro_forjado', baseColorFactor=c,
                              metallicFactor=0.92, roughnessFactor=0.30)
        elif k.startswith('tampa'):
            mat = PBRMaterial(name='tampa', baseColorFactor=[tampa_cor[0], tampa_cor[1], tampa_cor[2], 1.0],
                              metallicFactor=0.30, roughnessFactor=0.35)
        else:
            mat = PBRMaterial(name='parafuso', baseColorFactor=[0.55, 0.56, 0.58, 1.0],
                              metallicFactor=0.85, roughnessFactor=0.40)
        m.visual = trimesh.visual.TextureVisuals(material=mat)

    os.makedirs(SAIDA, exist_ok=True)
    destino = os.path.join(SAIDA, nome_saida)
    sc = trimesh.Scene()
    for k, m in geoms.items():
        sc.add_geometry(m, geom_name=k, node_name=k)
    sc.export(destino)

    pcd = None
    if 'parafuso' in pecas:
        pcd, n_nuts = pcd_dos_parafusos(pecas['parafuso'][0])
    else:
        n_nuts = 0

    b2 = sc.bounds
    eixo_giro = {0: 'X', 1: 'Y', 2: 'Z'}[ax]
    return {
        'arquivo': nome_saida,
        'fonte_glb': os.path.relpath(caminho, RAIZ),
        'nos_origem': [n for n, p, k in spec],
        'canto': canto,
        'aro_pol': aro_pol,
        'eixo_no_modelo': eixo_giro,
        'diametro_externo_mm': round(float(b2[1][1] - b2[0][1]) * 1000, 1),
        'largura_mm': round(float(b2[1][2] - b2[0][2]) * 1000, 1),
        'raio_externo_m': round(float((b2[1][1] - b2[0][1]) / 2), 4),
        'escala_de_normalizacao': round(s, 4),
        'diametro_no_modelo_mm': round(diam_ext_mm, 1),
        'diametro_alvo_mm': round(alvo_mm, 1),
        'pcd_medido_mm': round(pcd, 1) if pcd else None,
        'parafusos': n_nuts,
        'tris': int(sum(len(m.faces) for m in geoms.values())),
        'bytes': os.path.getsize(destino),
        'nota': nota,
    }


CARROS = {
    'ferrari': {
        'glb': 'models/ferrari-full.glb',
        # casado com o pneu extraido (peças/extrai-pneu.py): pneu dianteiro 672,5 mm
        # e traseiro 714,5 mm. 564,0 mm do modelo x fator do pneu = o aro entra no bead.
        'diam': {'dianteiro': 529.7, 'traseiro': 562.8},
        'nota': 'Ferrari 458 Italia — aro forjado de fabrica, 5 raios, tampa amarela. 8,5Jx20 ET46 (diant.) / 10,5Jx20 ET58 (tras.).',
        'cantos': {
            'dianteiro': (20, [('wheel_3', 'aro', None), ('rim_fr', 'aro', None),
                               ('centre_3', 'tampa', None), ('nuts_3', 'parafuso', None)]),
            'traseiro':  (20, [('wheel', 'aro', None), ('rim_rr', 'aro', None),
                               ('centre', 'tampa', None), ('nuts', 'parafuso', None)]),
        },
    },
    # Corvette C5: aro em 4 nos separados por canto; freio e pneu ficam de fora.
    # +Z no modelo = eixo dianteiro (disco 371 mm = 17"); -Z = traseiro (393 mm = 18").
    'corvette': {
        'glb': 'models/corvette-full.glb',
        'nota': 'Corvette C5 — aro de fabrica 5 raios finos (17x8.5 diant. / 18x9.5 tras.), PCD 5x120,65. Glb do acervo (corvette-full).',
        'cantos': {
            'dianteiro': (17, [('inner_rim-material', 'aro', None), ('rim-material', 'aro', None),
                               ('wheel_badge-material', 'tampa', None)]),
            'traseiro':  (18, [('inner_rim-material_2', 'aro', None), ('rim-material_2', 'aro', None),
                               ('wheel_badge-material_2', 'tampa', None)]),
        },
        'aro_cor': (0.78, 0.79, 0.81),
        'tampa_cor': (0.10, 0.10, 0.11),
    },
    # BMW: os 4 cantos vem fundidos, agrupados por MATERIAL. Separados por ilha+quadrante.
    # eixo de giro = Y (o disco e fino em Y).
    'bmw': {
        'glb': 'models/bmw-opt.glb',
        'nota': 'BMW E36/E46 do acervo — aros fundidos no no por material; 4 cantos separados por ilha. PCD 5x120.',
        'inverter': True,
        'aro_cor': (0.80, 0.81, 0.82),
        'tampa_cor': (0.12, 0.12, 0.13),
        'cantos': {
            'dianteiro': (17, [('rim_Carpaint Flakes Silver_0', 'aro', (-1, -1)),
                               ('rim_Carpaint Flakes Silver0_0', 'aro', (-1, -1)),
                               ('rim_Aluminium Brushed Clean_0', 'aro', (-1, -1))]),
            'traseiro':  (17, [('rim_Carpaint Flakes Silver_0', 'aro', (1, 1)),
                               ('rim_Carpaint Flakes Silver0_0', 'aro', (1, 1)),
                               ('rim_Aluminium Brushed Clean_0', 'aro', (1, 1))]),
        },
    },
}


def roda(carro, so_canto=None):
    c = CARROS[carro]
    caminho = os.path.join(RAIZ, c['glb'])
    relas = []
    os.makedirs(SAIDA, exist_ok=True)
    for canto, (aro_pol, spec) in c['cantos'].items():
        if so_canto and canto != so_canto:
            continue
        nome = f"{carro}_aro_{aro_pol}_{canto}.glb"
        r = extrai(caminho, canto, spec, nome, aro_pol, c['nota'],
                   material_aro=c.get('aro_cor'), inverter=c.get('inverter', False),
                   tampa_cor=c.get('tampa_cor', (0.972, 0.80, 0.0)),
                   alvo_mm_forcado=c.get('diam', {}).get(canto))
        relas.append(r)
        print(json.dumps(r, ensure_ascii=False, indent=1))
    arq = os.path.join(SAIDA, f'{carro}_aros.json')
    antigo = []
    if os.path.exists(arq):
        try:
            antigo = [x for x in json.load(open(arq)) if x.get('canto') not in {y['canto'] for y in relas}]
        except Exception:
            antigo = []
    with open(arq, 'w') as f:
        json.dump(antigo + relas, f, ensure_ascii=False, indent=1)
    return relas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('carro', nargs='?')
    ap.add_argument('--canto')
    ap.add_argument('--lista', action='store_true')
    ap.add_argument('--todos', action='store_true')
    a = ap.parse_args()

    if a.lista:
        for cid, c in CARROS.items():
            print(cid, c['glb'], [f'{k}:{v[0]}"' for k, v in c['cantos'].items()])
        return
    if a.todos:
        for cid in CARROS:
            print(f'== {cid}')
            roda(cid)
        return
    if not a.carro or a.carro not in CARROS:
        raise SystemExit(f'escolha: {list(CARROS)}')
    roda(a.carro, a.canto)


if __name__ == '__main__':
    main()
