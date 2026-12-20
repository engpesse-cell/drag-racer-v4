import json, glob, collections, datetime as dt

AGORA = dt.datetime(2026,11,18,6,13,20,tzinfo=dt.timezone.utc)  # 07:13 CET
DESDE = AGORA - dt.timedelta(hours=3)

def pz(s):
    if not s: return None
    return dt.datetime.fromisoformat(s.replace('Z','+00:00'))

sessoes = collections.OrderedDict()
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f):
        ln=ln.strip()
        if not ln: continue
        try: d=json.loads(ln)
        except: continue
        amb = d.get('ambiente') or {}
        ua = amb.get('ua') or d.get('_ua') or ''
        if 'Macintosh' not in ua and 'iPhone' not in ua: continue
        sid = d.get('sessao')
        t = pz(amb.get('quando')) or pz(d.get('_servidor_quando'))
        if not t: continue
        sessoes.setdefault(sid, {'ev':[], 'ua':ua, 'f':f})

for sid,s in sessoes.items():
    s['ev'].sort(key=lambda r: pz((r.get('ambiente') or {}).get('quando') or r.get('_servidor_quando')))

# filtra último 3h (bateu dentro da janela)
alvo = {}
for sid,s in sessoes.items():
    ts=[pz((r.get('ambiente') or {}).get('quando') or r.get('_servidor_quando')) for r in s['ev']]
    ts=[t for t in ts if t]
    if not ts: continue
    if ts[-1] >= DESDE:
        s['ini']=ts[0]; s['fim']=ts[-1]; s['ts']=ts
        alvo[sid]=s

print('janela UTC:', DESDE.isoformat(), '->', AGORA.isoformat())
print('sessoes dono na janela:', len(alvo))
for sid,s in sorted(alvo.items(), key=lambda kv: kv[1]['ini']):
    dur=(s['fim']-s['ini']).total_seconds()
    print(f"\n=== {sid} | {s['ua'][:70]}")
    print(f"    ini={s['ini'].strftime('%H:%M:%S')}Z  fim={s['fim'].strftime('%H:%M:%S')}Z  dur={dur:.0f}s  eventos={len(s['ev'])}")
    # buracos
    for i in range(1,len(s['ts'])):
        g=(s['ts'][i]-s['ts'][i-1]).total_seconds()
        if g>4: print(f"    BURACO {g:.1f}s em +{(s['ts'][i-1]-s['ini']).total_seconds():.0f}s (volta {s['ts'][i].strftime('%H:%M:%S')}Z)")
