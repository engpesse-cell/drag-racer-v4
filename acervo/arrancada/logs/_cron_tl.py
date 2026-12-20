import json, glob, datetime as dt, re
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

since = dt.datetime(2026,11,17,23,35,20,tzinfo=dt.timezone.utc)
own=[r for r in rows if r['_t'] and r['_t']>=since and ('Macintosh' in (r.get('_ua') or '') or 'iPhone' in (r.get('_ua') or ''))]
own.sort(key=lambda x:x['_t'])

OPEN=[r for r in own if r.get('tipo')=='abertura-principal']
print("ABERTURAS:",len(OPEN))
for i,o in enumerate(OPEN):
    s=o['sessao']
    # tudo desta sessao + beacons sem-id imediatamente em volta
    prox = OPEN[i+1]['_t'] if i+1<len(OPEN) else dt.datetime(2026,11,18,2,35,20,tzinfo=dt.timezone.utc)
    ev=[r for r in rows if r.get('sessao')==s and o['_t']<=r['_t']<=prox]
    ev.sort(key=lambda x:x['_t'])
    t0=ev[0]['_t']
    print(f"\n===== {s}  abertura {t0.strftime('%H:%M:%S.%f')[:12]} UTC")
    print(f"  batidas com log: {len(ev)}   ultima: {ev[-1]['_t'].strftime('%H:%M:%S')}  DURACAO={(ev[-1]['_t']-t0).total_seconds():.1f}s")
    # beacons sem-id nesse intervalo
    be=[r for r in rows if r.get('sessao')=='sem-id' and t0<=r['_t']<=prox and 'Macintosh' in (r.get('_ua') or '')]
    for b in be:
        print(f"   beacon sem-id +{(b['_t']-t0).total_seconds():.2f}s  ms={b.get('ms_desde_abertura')} enviados={b.get('enviados')} linhas={len(b.get('linhas') or [])}")
    prev=None
    for e in ev:
        sec=(e['_t']-t0).total_seconds()
        gp=f"  GAP {sec-prev:.1f}s" if prev is not None and sec-prev>4 else ""
        if prev is not None and sec-prev>4: print(f"  >>> BURACO de {sec-prev:.1f}s no segundo {prev:.0f} -> {sec:.0f}{gp}")
        prev=sec
    # ultimos eventos nas linhas do ultimo pacote
    ls=[]
    for e in ev:
        for l in (e.get('linhas') or []): ls.append((e['_t'],str(l)))
    print("  ultimos eventos antes de morrer:")
    for t,l in ls[-5:]:
        print(f"    {t.strftime('%H:%M:%S')} {l[:150]}")
    # scripts e globais
    for t,l in ls:
        if '[scripts]' in l or '[globais]' in l:
            print("   *",l[:220])
    # build
    for t,l in ls:
        if '[build]' in l:
            b=json.loads(l.split('[build] ',1)[1])
            print("   BUILD reportado: gerado",b['gerado'])
            print("     hub.js",b['arquivos'].get('hub.js')," pista.js",b['arquivos'].get('pista.js'),
                  " index",b['arquivos'].get('index.html')," jogo",b['arquivos'].get('jogo.js'))
            print("     arquivos no manifesto:",len(b['arquivos']))
            break
    else:
        print("   BUILD reportado: NENHUM (morreu antes do +557ms)")
