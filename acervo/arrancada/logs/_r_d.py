import json,re,collections,datetime as dt
P='/root/arrancada/logs/acessos-2026-11-17.jsonl'
def pt(s):
    s=s.replace('Z','+00:00'); d=dt.datetime.fromisoformat(s)
    return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)
S=collections.defaultdict(list)
allrows=[]
for l in open(P):
    d=json.loads(l); allrows.append(d); S[d['sessao']].append(d)
print('ULTIMA linha do arquivo (qualquer UA):', allrows[-1]['_servidor_quando'], allrows[-1]['_ua'][:60])
print('ULTIMA linha com Mac/iPhone:', max((x['_servidor_quando'] for x in allrows if 'Macintosh' in (x['_ua'] or '') or 'iPhone' in (x['_ua'] or ''))))

sid='smwl0dq8j9m6vo'
v=sorted(S[sid],key=lambda x:x['_servidor_quando'])
print('\n--- %s: %d registros, srv %s -> %s'%(sid,len(v),v[0]['_servidor_quando'],v[-1]['_servidor_quando']))
# deltas
b=[(x.get('ms_desde_abertura'),x) for x in v if x.get('tipo')=='batida']
b.sort(key=lambda t:t[0])
ds=collections.Counter()
for i in range(1,len(b)):
    dms=round((b[i][0]-b[i-1][0])/100)/10
    ds[dms]+=1
print('deltas (s->n):',sorted(ds.items())[:25])
print('ultimos 6 beats (ms, enviados, srv):')
for ms,x in b[-6:]: print('  ',ms,x.get('enviados'),x['_servidor_quando'])
# scripts ao longo do tempo
print('\n[scripts] occurrences:')
seen=set()
for x in v:
    for ln in (x.get('linhas') or []):
        s=str(ln)
        if '[scripts]' in s or '[globais]' in s:
            k=(s.split(']')[0],s.split(']',1)[1][:200])
            if k not in seen:
                seen.add(k); print('  ',s[:220])
# tags por tempo
print('\ntags timeline (ultimos 40 eventos):')
ev=[]
for x in v:
    for ln in (x.get('linhas') or []):
        ev.append(str(ln))
for e in ev[-40:]: print('  ',e[:170])
