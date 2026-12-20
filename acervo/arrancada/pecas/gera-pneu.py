# gera-pneu.py — PNEU SEPARADO A PARTIR DA MEDIDA DA FICHA ("265/40 R17").
#
# Ordem do dono (21/11/26): "Você também que criar os pneus separados pra colocar no aro".
#
# Nem todo modelo traz pneu: o `ferrari-full.glb` traz borracha (extrai-pneu.py tira de lá),
# mas o `corvette-full.glb` traz SÓ O ARO — nenhuma malha de borracha (conferido: 0 malha
# com material tire/rubber e nenhuma geometria de 650 mm). Nesses casos o pneu é gerado
# pela MEDIDA DA FICHA, não chutado: diâmetro externo = aro*25,4 + 2*(largura*aspecto/100).
#
# Contrato do jogo (CONTRATO-RODAS-GPT.md): 1 unidade = 1 metro, eixo de giro em Z,
# cubo na origem, face externa em +Z. Este script respeita os três.
#
# Uso: gera-pneu.py corvette di 265/40R17
#      gera-pneu.py corvette te 295/35R18
import json
import os
import sys

import numpy as np
import trimesh
from trimesh.creation import revolve
from trimesh.visual.material import PBRMaterial

RAIZ = '/root/arrancada'
SAIDA = os.path.join(RAIZ, 'models/pneus')
POLEGADA = 25.4
SEGMENTOS = 96


def medida(espec):
    """'265/40R17' -> (largura 265 mm, aspecto 40, aro 17 pol)."""
    import re
    m = re.match(r'^\s*(\d+)\s*/\s*(\d+)\s*[Rr]?\s*(\d+)\s*$', str(espec))
    if not m:
        raise ValueError('medida de pneu fora do padrão largura/aspecto R aro: %r' % (espec,))
    larg, aspecto, aro = m.groups()
    return float(larg), float(aspecto), float(aro)


def perfil(r_aro, meia, h):
    """Meia seção do pneu (raio, z) do talão interno ao talão externo.

    10 pontos: talão, parede, barriga, ombro, banda de rodagem (reta), ombro,
    barriga, parede, talão. A banda reta é o que dá a leitura de pneu na tela.
    """
    p = []
    r_talao = r_aro + 0.004
    p.append((r_talao, -meia + 0.008))            # talão interno
    p.append((r_talao, -meia))                    # encosto no aro
    p.append((r_aro + 0.58 * h, -meia - 0.0015))  # parede / barriga máx.
    p.append((r_aro + 0.86 * h, -meia + 0.004))   # ombro interno
    p.append((r_aro + h - 0.006, -meia + 0.026))  # canto do ombro
    p.append((r_aro + h, -meia + 0.048))          # início da banda
    p.append((r_aro + h, meia - 0.048))           # fim da banda
    p.append((r_aro + h - 0.006, meia - 0.026))
    p.append((r_aro + 0.86 * h, meia - 0.004))
    p.append((r_aro + 0.58 * h, meia + 0.0015))
    p.append((r_talao, meia))
    p.append((r_talao, meia - 0.008))
    return np.array(p, dtype=float)


def gera(nome, canto, espec):
    larg_mm, aspecto, aro_pol = medida(espec)
    r_aro = aro_pol * POLEGADA / 2000.0          # raio do talão, em metros
    meia = larg_mm / 2000.0                      # meia largura
    h = larg_mm * aspecto / 100.0 / 1000.0       # altura da parede
    r_out = r_aro + h
    linha = perfil(r_aro, meia, h)
    m = revolve(linha, sections=SEGMENTOS)
    m.apply_scale(0.001) if m.extents.max() > 10 else None   # revolve pode sair em mm
    m.merge_vertices()
    m.fix_normals()

    mat = PBRMaterial(name='pneu_borracha', baseColorFactor=[0.045, 0.045, 0.05, 1.0],
                      metallicFactor=0.0, roughnessFactor=0.92)
    m.visual = trimesh.visual.TextureVisuals(material=mat)

    eixo = int(np.argmin(m.extents))             # eixo curto = largura do pneu
    if eixo != 2:                                # contrato: largura em Z
        m.apply_transform(trimesh.transformations.rotation_matrix(
            np.pi / 2, [1, 0, 0] if eixo == 1 else [0, 1, 0]))
        eixo = int(np.argmin(m.extents))
    c = m.centroid
    m.apply_translation([-c[0], -c[1], -(m.bounds[0][2] + m.bounds[1][2]) / 2.0])

    ext = m.extents
    sufixo = '%d' % round(aro_pol)
    canto_longo = {'di': 'dianteiro', 'de': 'dianteiro',
                   'ti': 'traseiro', 'te': 'traseiro'}.get(canto, canto)
    nome_saida = '%s_pneu_%s_%s.glb' % (nome, sufixo, canto_longo)
    os.makedirs(SAIDA, exist_ok=True)
    dst = os.path.join(SAIDA, nome_saida)
    trimesh.Scene(geometry={'pneu': m}).export(dst, include_normals=True)
    rel = {'carro': nome, 'canto': canto, 'medida': espec,
           'aro_pol': aro_pol, 'largura_mm': larg_mm, 'aspecto': aspecto,
           'diametro_externo_mm': round(2 * r_out * 1000, 1),
           'raio_m': round(r_out, 4),
           'largura_medida_mm': round(ext[2] * 1000, 1),
           'diametro_medido_mm': round(max(ext[0], ext[1]) * 1000, 1),
           'tris': int(len(m.faces)), 'arquivo': nome_saida,
           'bytes': os.path.getsize(dst),
           'original': 'GERADO pela ficha (modelo não tem borracha)'}
    print(json.dumps(rel, ensure_ascii=False))
    return rel


if __name__ == '__main__':
    if len(sys.argv) < 4:
        print('uso: gera-pneu.py <carro> <di|te|de|ti> "<largura>/<aspecto>R<aro>"')
        sys.exit(2)
    gera(sys.argv[1], sys.argv[2], sys.argv[3])
