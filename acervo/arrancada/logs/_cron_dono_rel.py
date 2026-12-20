import json, glob, datetime, collections, re

rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if ln:
            try: rows.append(json.loads(ln))
            except: pass

def dt(r): return datetime.datetime.fromisoformat(r['_servidor_quando'])
last=max(dt(r) for r in rows); corte=last-datetime.timedelta(hours=3)
def uaof(r): return (r.get('_ua') or '')+' | '+((r.get('ambiente') or {}).get('ua') or '')
def dono(r):
    u=uaof(r); return ('Macintosh' in u) or ('iPhone' in u)

d3=[r for r in rows if dono(r) and dt(r)>=corte]
by=collections.OrderedDict()
for r in d3: by.setdefault(r['sessao'],[]).append(r)

def cet(x): return (x+datetime.timedelta(hours=1)).strftime('%H:%M:%S')

for s,rs in by.items():
    rs=sorted(rs,key=dt)
    amb=(rs[0].get('ambiente') or {})
    ua=rs[0].get('_ua') or amb.get('ua') or ''
    modelo='iPhone' if 'iPhone' in ua else 'Mac'
    t0,t1=dt(rs[0]),dt(rs[-1])
    dur=(t1-t0).total_seconds()
    ab=[x for x in rs if x['tipo']=='abertura-principal']
    if not ab:
        print(f'\n### {s} [{modelo}] SEM abertura-principal | {len(rs)} batidas {cet(t0)}→{cet(t1)} ({dur:.0f}s) ua={ua[:70]}')
        continue
    # buracos > 4s usando timestamps do servidor
    gaps=[]
    for a,b in zip(rs,rs[1:]):
        g=(dt(b)-dt(a)).total_seconds()
        if g>4: gaps.append((round((dt(a)-t0).total_seconds()),round(g,1)))
    # tambem por ms_desde_abertura
    mss=[x.get('ms_desde_abertura') for x in rs if isinstance(x.get('ms_desde_abertura'),int)]
    gaps2=[]
    for a,b in zip(mss,mss[1:]):
        g=(b-a)/1000
        if g>4: gaps2.append((a/1000,round(g,1)))
    # scripts / globais: pegar da ultima batida (buffer cumulativo)
    todas=[]
    seen=set()
    for x in rs:
        for L in (x.get('linhas') or []):
            if L not in seen:
                seen.add(L); todas.append(L)
    scripts=[L for L in todas if '[scripts]' in L]
    globais=[L for L in todas if '[globais]' in L]
    build=[L for L in todas if '[build]' in L]
    # eventos de interacao/tela
    evs=[L for L in todas if re.search(r'\[(click|pointerdown|touchstart|tela|erro|error|dcl|load|tempo|fps|quadro)\]', L)]
    print(f'\n### {s} [{modelo}] {cet(t0)}→{cet(t1)} dur={dur:.0f}s ({len(rs)} batidas) tela={amb.get("tela")} dpr={amb.get("dpr")} idioma={amb.get("idioma")} plat={amb.get("plataforma")}')
    print('  UA:', ua[:110])
    print('  marcadores bruto:', [x['tipo'] for x in rs if x['tipo']!='batida'])
    print('  gaps_servidor>4s:', gaps if gaps else 'nenhum')
    print('  gaps_ms>4s:', gaps2 if gaps2 else 'nenhum')
    print('  ultimo ms_desde_abertura:', mss[-1] if mss else None)
    print('  scripts:', [L[:400] for L in scripts[:2]] or 'SEM linha [scripts]')
    print('  globais:', [L[:300] for L in globais[:2]] or 'SEM linha [globais]')
    print('  build:', build[-1][:200] if build else 'SEM [build]')
    print('  ULTIMOS EVENTOS:')
    for L in evs[-6:]:
        print('    ', L[:230])
