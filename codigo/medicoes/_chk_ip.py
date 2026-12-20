import json,collections
from datetime import datetime

CUT=datetime.fromisoformat('2026-11-17T15:24:00+00:00')
ipua=collections.Counter(); uas=set(); amb_ip=collections.Counter()
for l in open('/root/arrancada/logs/acessos-2026-11-17.jsonl'):
    try: d=json.loads(l)
    except: continue
    t=datetime.fromisoformat(d['_servidor_quando'])
    if t<CUT: continue
    u=d.get('_ua','')
    k='DONO' if ('Macintosh' in u or 'iPhone' in u) else ('HEADLESS' if 'Headless' in u else 'OUTRO')
    ipua[(d.get('_ip'),k)]+=1
    uas.add((k,u[:115]))
    a=d.get('ambiente') or {}
    if a: amb_ip[(k,a.get('plataforma'),a.get('idioma'),a.get('tela'),a.get('dpr'))]+=1
for k,v in ipua.most_common(20): print(k,v)
print('--- ambiente (plataforma/idioma/tela/dpr):')
for k,v in amb_ip.most_common(20): print(k,v)
