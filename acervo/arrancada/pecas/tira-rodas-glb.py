#!/usr/bin/env python3
"""tira-rodas-glb.py — remove as rodas editando o proprio glTF (sem reencodar).
Preserva textura, material, extensao e Draco. Uso: tira-rodas-glb.py carro [--so-prova]
"""
import json, struct, sys, os, re

MODELOS = '/var/www/bancada/models'

# nomes/prefixos dos nos que sao roda (aro, pneu, freio). Conferido no probe-roda.
RODAS = {
    # no -opt as 4 rodas do mesmo material viraram UMA malha so
    'audi': ['Object_5', 'Object_6'],          # 8952 = 4 aros | 2016 = 4 pneus
    'ej22b': ['Object_184', 'Object_181'],      # 10208 = 4 aros | 2016 = 4 pneus
    '2jz': None,          # casado por CHAVE (wheel/rim/tyre/tormoz)
    'hayabusa': None,     # idem
    'bmw': ['rim_Carpaint Flakes Silver_0', 'rim_Carpaint Flakes Silver0_0',
            'rim_Aluminium Brushed Clean_0', 'rim_Material #488_0',
            'Cylinder002_Material #149_0'],
    # kart: 4 rodas = objetos Cylinder.008..011, cada um com 2 malhas (aro + pneu)
    'kart': ['Cylinder.008_Material_0', 'Cylinder.008_Material.001_0',
             'Cylinder.009_Material_0', 'Cylinder.009_Material.001_0',
             'Cylinder.010_Material_0', 'Cylinder.010_Material.001_0',
             'Cylinder.011_Material_0', 'Cylinder.011_Material.001_0'],
}
CHAVE = re.compile(r'(wheel|rim|tyre|tire|pneu|aro|tormoz|disk_|chargespeed|esta80_wheel)', re.I)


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


def tris(js):
    t = 0
    vivos = {n['mesh'] for n in js['nodes'] if 'mesh' in n}
    for mi, m in enumerate(js.get('meshes', [])):
        if mi not in vivos:
            continue
        for p in m['primitives']:
            a = js['accessors'][p['indices']] if 'indices' in p else \
                js['accessors'][p['attributes']['POSITION']]
            t += a['count'] // 3
    return t


def roda(carro, escreve=True):
    alvo = f'{MODELOS}/{carro}-opt.glb'
    if not os.path.exists(alvo):
        alvo = f'{MODELOS}/{carro}-full.glb'      # convertido do .gltf fonte
    if not os.path.exists(alvo):
        print(f'  {carro}: sem GLB fonte — nada a fazer')
        return None
    js, bn = le_glb(alvo)
    nos = js['nodes']
    nomes = {i: (n.get('name') or '') for i, n in enumerate(nos)}
    lista = RODAS.get(carro)
    matar = set()
    for i, nm in nomes.items():
        if 'mesh' not in nos[i]:
            continue          # osso/grupo NAO sai: quebra a skin do corpo
        if (lista and nm in lista) or (lista is None and CHAVE.search(nm)):
            matar.add(i)
    # filhos de no morto tambem morrem
    for i in list(matar):
        for c in nos[i].get('children', []) or []:
            matar.add(c)
    print(f'  {carro}: {len(nos)} nos | rodas casadas: {len(matar)} -> '
          f'{[nomes[i] for i in sorted(matar)][:8]}')
    if not matar:
        print('  NADA casado por nome — nao invento.')
        return None
    antes = tris(js)
    # NAO removo o indice do no (isso quebra skin/children e o arquivo nao abre):
    # tiro a malha do no e deixo o prune do gltf-transform apagar geometria orfa.
    for i in matar:
        nos[i].pop('mesh', None)
        nos[i].pop('children', None)
    depois = tris(js)
    print(f'  tris {antes} -> {depois} (fora {antes - depois})')
    if escreve:
        dst = f'{MODELOS}/{carro}-sem-rodas.glb'
        tmp = f'/tmp/{carro}-raw.glb'
        grava_glb(tmp, js, bn)
        # prune apaga a geometria orfa (as malhas que ficaram sem no) e compacta
        import subprocess
        # prune (apaga geometria orfa) + draco (senao o GLB triplica e o celular sofre)
        r = subprocess.run(['npx', '--no-install', 'gltf-transform', 'optimize', tmp, dst,
                            '--compress', 'draco', '--texture-compress', 'webp',
                            '--simplify', 'false'],
                           capture_output=True, text=True, cwd=MODELOS)
        if r.returncode != 0:
            print('  ERRO no prune:', r.stderr[-300:])
            grava_glb(dst, js, bn)
        byt = os.path.getsize(dst)
        print(f'  gravado: {dst} {byt} bytes')
    return {'carro': carro, 'tris_antes': antes, 'tris_depois': depois,
            'nos_removidos': [nomes[i] for i in sorted(matar)]}


if __name__ == '__main__':
    carros = [a for a in sys.argv[1:] if not a.startswith('--')]
    prova = '--so-prova' in sys.argv
    for c in carros:
        print('=' * 60)
        roda(c, escreve=not prova)
