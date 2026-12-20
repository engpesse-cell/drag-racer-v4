import json
d = json.load(open('/root/arrancada/bancada/prova_offline.json'))
print('%-8s %4s %8s %8s %8s %8s %8s' % ('carro', 'cil', 'motor', 'pneu', 'torcida', 'tudo', 'lenta'))
for r in d:
    print('%-8s %4s %8.1f %8.1f %8.1f %8.1f %8.1f' % (r['id'], r.get('cil', '?'), r['motor']['dbfs'],
          r['pneu']['dbfs'], r['torcida']['dbfs'], r['tudo']['dbfs'], r['lenta']['dbfs']))
