import json, glob, datetime as dt
from collections import defaultdict

def parse(ts):
    try: return dt.datetime.fromisoformat(ts.replace('Z','+00:00'))
    except Exception: return None

rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for line in open(f,errors='replace'):
        line=line.strip()
        if not line: continue
        try: d=json.loads(line)
        except Exception: continue
        d['_t']=parse(d.get('_servidor_quando')) or parse(d.get('ambiente',{}).get('quando'))
        rows.append(d)

def cls(d):
    u=(d.get('_ua') or '')
    if 'iPhone' in u or 'iPad' in u: return 'iOS'
    if 'Macintosh' in u: return 'Mac'
    if 'HeadlessChrome' in u: return 'Headless(meu)'
    if 'Android' in u: return 'Android'
    if 'Windows' in u: return 'Windows'
    return 'outro/'+u[:40]

since = dt.datetime(2026,11,17,23,35,20,tzinfo=dt.timezone.utc)
w=[r for r in rows if r['_t'] and r['_t']>=since]

# sessoes reais: agrupa por sessao != sem-id
by=defaultdict(list)
for r in w:
    s=r.get('sessao')
    if s and s!='sem-id': by[s].append(r)

print("=== SOBREVIVENCIA POR CLASSE (janela 3h) ===")
agg=defaultdict(list)
for s,ev in by.items():
    ev.sort(key=lambda x:x['_t'])
    k=cls(ev[0])
    agg[k].append((ev[-1]['_t']-ev[0]['_t']).total_seconds())
for k,v in sorted(agg.items()):
    v.sort()
    print(f"{k:14} sessoes={len(v):3}  min={v[0]:.0f}s  mediana={v[len(v)//2]:.0f}s  max={v[-1]:.0f}s")

print("\n=== DETALHE sessoes Mac/iOS na janela ===")
for s,ev in sorted(by.items(), key=lambda kv: kv[1][0]['_t']):
    ev.sort(key=lambda x:x['_t'])
    k=cls(ev[0])
    if k not in ('Mac','iOS'): continue
    dur=(ev[-1]['_t']-ev[0]['_t']).total_seconds()
    has3d=any('[3D]' in str(l) for e in ev for l in (e.get('linhas') or []))
    clicks=[l for e in ev for l in (e.get('linhas') or []) if '[click]' in str(l) or '[pointerdown]' in str(l)]
    erros=[l for e in ev for l in (e.get('linhas') or []) if '[erro]' in str(l)]
    print(f"{s} {k} dur={dur:.1f}s batidas={len(ev)} cliques={len(clicks)} erros={len(erros)} 3D={has3d} inicio={ev[0]['_t'].strftime('%H:%M:%S')}")

print("\n=== quantas linhas 'sem-id' na janela:", len([r for r in w if r.get('sessao')=='sem-id']))
