import json, re
from datetime import datetime, timezone, timedelta
CUT=datetime.now(timezone.utc)-timedelta(hours=3)
rows=[]
for line in open('/root/arrancada/logs/acessos-2026-11-17.jsonl',encoding='utf-8'):
    line=line.strip()
    if not line: continue
    try: d=json.loads(line)
    except: continue
    try: t=datetime.fromisoformat(d['_servidor_quando'].replace('Z','+00:00'))
    except: continue
    if t<CUT: continue
    d['_t']=t; rows.append(d)
rows.sort(key=lambda d:d['_t'])
# so MacIntel (dono real Mac) + SEM-AMB Mac
def ismac(d):
    a=d.get('ambiente') or {}
    plat=a.get('plataforma')
    ua=a.get('ua') or d.get('_ua') or ''
    if plat=='MacIntel': return True
    if not a and 'Macintosh' in ua: return True
    return False
mac=[d for d in rows if ismac(d)]
print("mac rows:", len(mac))
sess={}
for d in mac: sess.setdefault(d['sessao'],[]).append(d)
for sid,evs in sorted(sess.items(), key=lambda kv: kv[1][0]['_t']):
    evs.sort(key=lambda x:x['_t'])
    print("\n### ", sid, len(evs), evs[0]['_t'].strftime('%H:%M:%S'),'->',evs[-1]['_t'].strftime('%H:%M:%S'), f"{(evs[-1]['_t']-evs[0]['_t']).total_seconds():.0f}s")
    seen=set()
    for d in evs:
        for l in (d.get('linhas') or []):
            body=re.sub(r'^\+\d+ms\s*','',l)
            if body.startswith('[scripts]') or body.startswith('[globais]') or body.startswith('[build]'):
                if body[:80] not in seen:
                    seen.add(body[:80]); print("   ", d['_t'].strftime('%H:%M:%S'), body[:500])
