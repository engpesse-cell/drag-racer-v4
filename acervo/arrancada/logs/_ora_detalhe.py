import json, collections, re
from datetime import datetime, timezone, timedelta

P='/root/arrancada/logs/acessos-2026-11-17.jsonl'
recs=[]
with open(P) as f:
    for line in f:
        line=line.strip()
        if not line: continue
        d=json.loads(line)
        d['_ua0']=d.get('_ua') or (d.get('ambiente') or {}).get('ua','')
        d['ts']=datetime.fromisoformat(d['_servidor_quando'])
        recs.append(d)

for target in ['smwkieeefjcc1m','smwkop4xmjc0nu','smwkoqkg001g94']:
    ev=[d for d in recs if d['sessao']==target]
    ev.sort(key=lambda x:x['ts'])
    print('\n' + '='*100)
    print('SESSAO', target, 'beats', len(ev), 'de', ev[0]['ts'].strftime('%H:%M:%S'), 'a', ev[-1]['ts'].strftime('%H:%M:%S'))
    amb0=ev[0].get('ambiente') or {}
    print('UA:', ev[0]['_ua0'])
    print('URL:', amb0.get('url'), '| tela', amb0.get('tela'), '| dpr', amb0.get('dpr'), '| plataforma', amb0.get('plataforma'))
    # gaps
    gaps=[]
    for a,b in zip(ev, ev[1:]):
        dt=(b['ts']-a['ts']).total_seconds()
        if dt>4.0: gaps.append((a['ts'].strftime('%H:%M:%S'), b['ts'].strftime('%H:%M:%S'), round(dt,2)))
    print('GAPS>4s:', gaps if gaps else 'nenhum')
    # all unique lines
    seen=collections.OrderedDict()
    for d in ev:
        for L in (d.get('linhas') or []):
            if L not in seen: seen[L]=d['ts'].strftime('%H:%M:%S')
    print('--- LINHAS UNICAS (%d) ---' % len(seen))
    for L,t in seen.items():
        print('   [%s] %s' % (t, L))
