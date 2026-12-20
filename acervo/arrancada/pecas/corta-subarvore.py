# corta-subarvore.py — TIRA UMA SUBÁRVORE DE NÓS DO GLB PELO NOME DO NÓ RAIZ.
#
# Ordem do dono (21/11/26): tirar a roda que já veio dentro da malha do carro.
# No `ferrari-full.glb` a roda tem nome próprio e `tira-roda.py` (MODO NOME) resolve.
# Nos modelos estilo BeamNG (ex.: `corvette-full.glb`, 302 malhas) a roda é um GRUPO:
#   che_corvettez06_02_wheellf  (raiz)
#     ├─ black-material / inner_rim-material / lip-material
#     ├─ lug-material / rim-material / valve_cap-material / wheel_badge-material
# Os filhos têm nomes genéricos ("black-material") usados em OUTRAS partes do carro,
# então regex por nome cortaria peça errada. Aqui o corte é pela ÁRVORE: apaga o nó
# raiz e todos os descendentes, e reindexa o resto — nenhuma malha de fora é tocada.
#
# Uso:
#   corta-subarvore.py <fonte.glb> <saida.glb> <raiz1,raiz2,...>
import json
import os
import struct
import sys
import time

MODELOS = '/var/www/bancada/models'


def le_glb(caminho):
    b = open(caminho, 'rb').read()
    magic, ver, tam = struct.unpack('<III', b[:12])
    assert magic == 0x46546C67, 'não é GLB'
    off, j, bin_ = 12, None, b''
    while off < tam:
        ln, tp = struct.unpack('<II', b[off:off + 8])
        dados = b[off + 8:off + 8 + ln]
        if tp == 0x4E4F534A:
            j = json.loads(dados)
        elif tp == 0x004E4942:
            bin_ = dados
        off += 8 + ln
    return j, bin_


def escreve_glb(j, bin_, caminho):
    js = json.dumps(j, separators=(',', ':')).encode('utf-8')
    js += b' ' * ((4 - len(js) % 4) % 4)
    bn = bin_ + b'\0' * ((4 - len(bin_) % 4) % 4)
    total = 12 + 8 + len(js) + (8 + len(bn) if bn else 0)
    with open(caminho, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(js), 0x4E4F534A))
        f.write(js)
        if bn:
            f.write(struct.pack('<II', len(bn), 0x004E4942))
            f.write(bn)
    return total


def corta(fonte, saida, raizes, escrever=True):
    src = fonte if os.path.isabs(fonte) else os.path.join(MODELOS, fonte)
    j, bin_ = le_glb(src)
    nos = j['nodes']
    tris_antes = 0
    for m in j.get('meshes', []):
        for pr in m['primitives']:
            if 'indices' in pr:
                tris_antes += j['accessors'][pr['indices']]['count'] // 3
    idx = {}
    for i, n in enumerate(nos):
        idx.setdefault(n.get('name'), []).append(i)

    rm = set()

    def marca(i):
        if i in rm:
            return
        rm.add(i)
        for c in nos[i].get('children', []):
            marca(c)

    achadas, faltando = [], []
    for nm in raizes:
        alvo = idx.get(nm)
        if not alvo:
            faltando.append(nm)
            continue
        for i in alvo:
            achadas.append((i, nm))
            marca(i)

    keep = [i for i in range(len(nos)) if i not in rm]
    remap = {o: n for n, o in enumerate(keep)}
    novos = []
    for i in keep:
        n = dict(nos[i])
        if 'children' in n:
            n['children'] = [remap[c] for c in n['children'] if c in remap]
        novos.append(n)
    j['nodes'] = novos
    for s in j.get('scenes', []):
        s['nodes'] = [remap[i] for i in s.get('nodes', []) if i in remap]
    for a in j.get('animations', []):
        a['channels'] = [c for c in a.get('channels', [])
                         if c['target'].get('node') in remap]
        for c in a['channels']:
            c['target']['node'] = remap[c['target']['node']]

    malhas_rm = sum(1 for i in rm if 'mesh' in nos[i])
    tris_rm = 0
    for i in rm:
        if 'mesh' in nos[i]:
            for pr in j['meshes'][nos[i]['mesh']]['primitives']:
                if 'indices' in pr:
                    tris_rm += j['accessors'][pr['indices']]['count'] // 3

    rel = {'fonte': os.path.basename(src), 'saida': saida,
           'raizes_pedidas': len(raizes), 'raizes_achadas': [a[1] for a in achadas],
           'raizes_faltando': faltando,
           'nos_removidos': len(rm), 'malhas_removidas': malhas_rm,
           'tris_antes': tris_antes, 'tris_removidos': tris_rm,
           'tris_depois': tris_antes - tris_rm,
           'pct': round(100.0 * tris_rm / max(tris_antes, 1), 1),
           'nos_restantes': len(novos)}
    if escrever:
        dst = saida if os.path.isabs(saida) else os.path.join(MODELOS, saida)
        rel['bytes'] = escreve_glb(j, bin_, dst)
    print(json.dumps(rel, ensure_ascii=False))
    return rel


if __name__ == '__main__':
    if len(sys.argv) < 4:
        print(__doc__ or 'uso: corta-subarvore.py fonte.glb saida.glb raiz1,raiz2')
        sys.exit(2)
    t0 = time.time()
    r = corta(sys.argv[1], sys.argv[2], sys.argv[3].split(','))
    print('# %.1fs' % (time.time() - t0), file=sys.stderr)
