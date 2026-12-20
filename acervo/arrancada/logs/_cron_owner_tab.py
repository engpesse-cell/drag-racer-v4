import json, glob
from datetime import datetime, timezone, timedelta
CUT = datetime.now(timezone.utc) - timedelta(hours=3)
rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for line in open(f, encoding='utf-8'):
        line=line.strip()
        if not line: continue
        try: d=json.loads(line)
        except: continue
        ua=d.get('_ua','') or ''
        amb=d.get('ambiente') or {}
        u2=amb.get('ua','') or ''
        if not any(k in ua+u2 for k in ('Macintosh','iPhone')): continue
        try: t=datetime.fromisoformat(d['_servidor_quando'].replace('Z','+00:00'))
        except: continue
        if t<CUT: continue
        d['_t']=t; rows.append(d)
rows.sort(key=lambda d:d['_t'])
print("total rows", len(rows), "| primeira", rows[0]['_t'].isoformat(), "| ultima", rows[-1]['_t'].isoformat())
print("agora", datetime.now(timezone.utc).isoformat())
# ultima batida geral do arquivo (qualquer UA)
lastall=None
for line in open('/root/arrancada/logs/acessos-2026-11-17.jsonl', encoding='utf-8'):
    try: d=json.loads(line)
    except: continue
    lastall=d
print("ULTIMA LINHA ARQUIVO:", lastall['_servidor_quando'], lastall['sessao'], (lastall.get('ambiente') or {}).get('plataforma'), lastall.get('motivo'))
sess={}
for d in rows: sess.setdefault(d['sessao'],[]).append(d)
print()
print(f"{'sessao':<16}{'plat':<9}{'tela':<10}{'ini':<9}{'fim':<9}{'dur':>6}{'bat':>5}{'gap>4':>6}  motivo")
for sid,evs in sorted(sess.items(), key=lambda kv: kv[1][0]['_t']):
    evs.sort(key=lambda x:x['_t'])
    a=evs[0].get('ambiente') or {}
    dur=(evs[-1]['_t']-evs[0]['_t']).total_seconds()
    gaps=sum(1 for x,y in zip(evs,evs[1:]) if (y['_t']-x['_t']).total_seconds()>4)
    big=max([(y['_t']-x['_t']).total_seconds() for x,y in zip(evs,evs[1:])] or [0])
    print(f"{sid:<16}{a.get('plataforma','?'):<9}{a.get('tela','?'):<10}{evs[0]['_t'].strftime('%H:%M:%S'):<9}{evs[-1]['_t'].strftime('%H:%M:%S'):<9}{dur:6.0f}{len(evs):5}{gaps:6}  {evs[0].get('motivo')} maxgap={big:.0f}s enviados={evs[-1].get('enviados')}")
