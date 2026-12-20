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
def amb(r): return r.get('ambiente') or {}
def brt(t): return (t-datetime.timedelta(hours=3)).strftime('%H:%M:%S')

# sem-id Mac
print('=== SEM-ID (Mac) ===')
si=[r for r in rows if r.get('sessao')=='sem-id' and 'Macintosh' in (r.get('_ua') or '')]
print('n',len(si),'de',brt(dt(si[0])),'a',brt(dt(si[-1])))
for r in si[:3]+si[-3:]:
    print(' ', brt(dt(r)), r['tipo'], r.get('motivo'), 'ms',r.get('ms_desde_abertura'),'env',r.get('enviados'),'amb',json.dumps(amb(r),ensure_ascii=False)[:160],'linhas',len(r.get('linhas') or []))
gaps=[round((dt(b)-dt(a)).total_seconds()) for a,b in zip(si,si[1:])]
print(' gaps(seg) sem-id:',gaps)

def dono(r):
    return 'Macintosh' in (r.get('_ua') or '') or 'iPhone' in (r.get('_ua') or '')
d3=[r for r in rows if dono(r) and dt(r)>=corte]
by=collections.OrderedDict()
for r in d3: by.setdefault(r['sessao'],[]).append(r)

print('\n\n================ SESSOES ================')
for s,rs in by.items():
    rs=sorted(rs,key=dt)
    a0=amb(rs[0]); ua=rs[0].get('_ua') or ''
    tipo='MAC' if a0.get('plataforma')=='MacIntel' else 'EMUL'
    t0,t1=dt(rs[0]),dt(rs[-1])
    gaps=[((dt(b)-dt(a)).total_seconds(), (dt(a)-t0).total_seconds()) for a,b in zip(rs,rs[1:])]
    grandes=[(round(g,1),round(at,0)) for g,at in gaps if g>4]
    fin=rs[-1]
    L=fin.get('linhas') or []
    offs=[int(re.match(r'\+(\d+)ms',x).group(1)) for x in L if re.match(r'\+(\d+)ms',x)]
    ult_off=max(offs) if offs else 0
    msm=fin.get('ms_desde_abertura') or 0
    print(f'\n--- {s} [{tipo}] {brt(t0)}→{brt(t1)} BRT | {len(rs)} batidas | dur={(t1-t0).total_seconds():.0f}s | tela={a0.get("tela")} dpr={a0.get("dpr")} toque={a0.get("toque")} idioma={a0.get("idioma")}')
    print('   buracos>4s:', len(grandes), (grandes[:12] if grandes else '—'), ('...' if len(grandes)>12 else ''))
    print(f'   buffer final: {len(L)} linhas, ultima em +{ult_off}ms de batida +{msm}ms -> mudo {msm-ult_off}ms')
    sc=[x for x in L if '[scripts]' in x]; gl=[x for x in L if '[globais]' in x]
    print('   scripts:', sc[0][:200] if sc else 'AUSENTE')
    print('   globais:', gl[0][:160] if gl else 'AUSENTE')
    print('   ULTIMAS 5:')
    for x in L[-5:]: print('     ', x[:200])
