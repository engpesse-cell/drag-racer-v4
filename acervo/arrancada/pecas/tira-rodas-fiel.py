#!/usr/bin/env python3
"""tira-rodas-fiel.py — remove as rodas SEM reencodar o GLB (o arquivo tem de abrir no jogo).

MOTIVO MEDIDO (21/11 16:5x): o caminho antigo (tira-rodas-glb.py -> `gltf-transform optimize
--compress draco --texture-compress webp`) gravou um bmw-sem-rodas.glb que o three r128 do
JOGO não desenha: 19 malhas carregadas, `renderer.info.render.calls` = 1 (só o chão) e
0,29% de pixels fora do fundo no print, contra 15,17% do bmw-opt.glb. Console:
"Cannot read properties of null (reading 'isGLBufferAttribute')" x2.
Ou seja: o arquivo era "aberto pelo trimesh" e morto no navegador — a pior entrega possível.

Este script só mexe no JSON do glTF: tira o `mesh` dos nós de roda. O binário original fica
intacto (geometria órfã continua no buffer, o arquivo fica maior, mas ABRE). Zero re-encode.

Uso: python3 tira-rodas-fiel.py bmw [--escreve]
"""
import json, struct, sys, os

MODELOS = '/var/www/bancada/models'
# nós de roda confirmados no probe (bbox no canto, centro baixo, eixo X):
#   rim_* = aro (4 cantos fundidos no nó por material) | Cylinder002 = pneu (y 0,002..0,24)
RODAS = {
    'bmw': ['rim_Carpaint Flakes Silver_0', 'rim_Carpaint Flakes Silver0_0',
            'rim_Aluminium Brushed Clean_0', 'rim_Material #488_0',
            'Cylinder002_Material #149_0'],
}


def le_glb(cam):
    d = open(cam, 'rb').read()
    assert d[:4] == b'glTF', 'nao e GLB'
    off, partes = 12, []
    while off < len(d):
        ln, tp = struct.unpack_from('<II', d, off)
        partes.append((tp, d[off + 8: off + 8 + ln]))
        off += 8 + ln
    js = json.loads([p for t, p in partes if t == 0x4E4F534A][0])
    bn = [p for t, p in partes if t == 0x004E4942]
    return js, (bn[0] if bn else b'')


def grava_glb(cam, js, bn):
    j = json.dumps(js, separators=(',', ':')).encode()
    j += b' ' * ((4 - len(j) % 4) % 4)
    b = bn + b'\0' * ((4 - len(bn) % 4) % 4)
    out = b'glTF' + struct.pack('<II', 2, 12 + 8 + len(j) + (8 + len(b) if b else 0))
    out += struct.pack('<II', len(j), 0x4E4F534A) + j
    if b:
        out += struct.pack('<II', len(b), 0x004E4942) + b
    open(cam, 'wb').write(out)
    return len(out)


def tris_vivos(js):
    """triângulos que os NÓS COM MALHA ainda referenciam (o que o jogo desenha)."""
    t = 0
    for n in js['nodes']:
        if 'mesh' not in n:
            continue
        for p in js['meshes'][n['mesh']]['primitives']:
            a = js['accessors'][p['indices']] if 'indices' in p else \
                js['accessors'][p['attributes']['POSITION']]
            t += a['count'] // 3
    return t


def roda(carro, escreve=True):
    src = f'{MODELOS}/{carro}-opt.glb'
    if not os.path.exists(src):
        src = f'{MODELOS}/{carro}-full.glb'
    js, bn = le_glb(src)
    nomes = [n.get('name') or '' for n in js['nodes']]
    lista = RODAS.get(carro)
    if not lista:
        print(f'  {carro}: sem lista de nós conferida — não invento.')
        return None
    matar = [i for i, nm in enumerate(nomes) if nm in lista and 'mesh' in js['nodes'][i]]
    falta = [x for x in lista if x not in nomes and x != 'Cylinder002_Material #149_0']
    antes = tris_vivos(js)
    for i in matar:
        js['nodes'][i].pop('mesh', None)
    depois = tris_vivos(js)
    print(f'  {carro}: {len(js["nodes"])} nós | rodas achadas {len(matar)}/{len(lista)} | '
          f'tris {antes} -> {depois} (fora {antes - depois})')
    if falta:
        print('  AVISO: nó(s) da lista não existem:', falta)
    if len(matar) < len(lista):
        print('  ABORTA: nem todo nó de roda foi casado (aro inventado é pior que aro faltando).')
        return None
    if escreve:
        dst = f'{MODELOS}/{carro}-sem-rodas.glb'
        byt = grava_glb(dst, js, bn)
        print(f'  gravado: {dst} {byt} bytes (sem re-encode, binário original intacto)')
    return {'carro': carro, 'tris_antes': antes, 'tris_depois': depois,
            'nos_rodas': [nomes[i] for i in matar]}


if __name__ == '__main__':
    escreve = '--escreve' in sys.argv
    for c in [a for a in sys.argv[1:] if not a.startswith('--')]:
        print('=' * 62)
        print(roda(c, escreve=escreve))
