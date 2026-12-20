import json
d = json.load(open('/root/arrancada/bancada/largada_som.json'))
for r in d:
    if 'erro' in r: continue
    print(r['id'], 'ref' if r.get('ref') else 'real',
          'pico mix', r['mix'].get('pico'), '| semPneu', r['semPneu'].get('pico'),
          '| soMotor', r['soMotor'].get('pico'), '| soVoz', r['soVoz'].get('pico'),
          '| soPneu', r['soPneu'].get('pico'), '| seg', r.get('seg'))
