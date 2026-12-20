import json, glob, datetime as dt
from collections import defaultdict

def parse(ts):
    try: return dt.datetime.fromisoformat(ts.replace('Z','+00:00'))
    except Exception: return None

rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for i,line in enumerate(open(f,errors='replace'),1):
        line=line.strip()
        if not line: continue
        try: d=json.loads(line)
        except Exception: continue
        d['_f']=f.split('/')[-1]; d['_ln']=i
        d['_t']=parse(d.get('_servidor_quando')) or parse(d.get('ambiente',{}).get('quando'))
        rows.append(d)

def ua(d): return d.get('_ua') or d.get('ambiente',{}).get('ua') or ''
since = dt.datetime(2026,11,17,23,35,20,tzinfo=dt.timezone.utc)
own=[r for r in rows if ('Macintosh' in ua(r) or 'iPhone' in ua(r)) and r['_t'] and r['_t']>=since]
own.sort(key=lambda x:x['_t'])
print("linhas dono na janela:",len(own),"\n")
for r in own:
    print(f"### {r['_t'].isoformat()} {r['_f']}:{r['_ln']} sessao={r.get('sessao')} tipo={r.get('tipo')} motivo={r.get('motivo')} ms={r.get('ms_desde_abertura')} enviados={r.get('enviados')}")
    amb=r.get('ambiente') or {}
    if amb: print("   url=",amb.get('url'),"tela=",amb.get('tela'),"dpr=",amb.get('dpr'),"idioma=",amb.get('idioma'))
    print("   ref=",r.get('_referer')," ip=",r.get('_ip'))
    for l in (r.get('linhas') or []):
        print("   |",str(l))
    print()
