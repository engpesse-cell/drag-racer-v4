import json
d = json.load(open('/root/arrancada/bancada/largada_som.json'))
print('n=', len(d))
for r in d:
    falhou = 'erro' in r
    print(r.get('id'), 'ref' if r.get('ref') else 'real', 'FALHOU' if falhou else 'ok')
    if falhou:
        print('  ', str(r['erro'])[:300])
    else:
        print('   chaves:', sorted(r.keys()))
        for k in ('mix', 'semPneu', 'soPneu', 'soVoz', 'soMotor'):
            if k in r and isinstance(r[k], dict):
                print('   ', k, 'len b64', len(r[k].get('pcm16', '')), 'n', r[k].get('n'))
        print('   cil', r.get('cil'), 'emenda', r.get('emenda'))
        print('   linha len', len(r.get('linha') or []))
