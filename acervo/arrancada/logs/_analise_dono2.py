import json, glob, datetime, collections

rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: rows.append(json.loads(ln))
        except Exception: pass

def ts(r):
    q=r.get('_servidor_quando') or (r.get('ambiente') or {}).get('quando')
    try: return datetime.datetime.fromisoformat(q.replace('Z','+00:00'))
    except Exception: return None

owner=[r for r in rows if ('Macintosh' in (r.get('_ua') or '') or 'iPhone' in (r.get('_ua') or ''))]
by=collections.OrderedDict()
for r in owner: by.setdefault(r.get('sessao'), []).append(r)

for s, rs in by.items():
    rs=[r for r in rs if ts(r)]
    rs.sort(key=ts)
    t0,t1=ts(rs[0]),ts(rs[-1])
    dur=(t1-t0).total_seconds()
    print("="*100)
    print(f"SESSAO {s}  linhas={len(rs)}  {t0.isoformat()} -> {t1.isoformat()}  dur={dur:.1f}s")
    amb=rs[0].get('ambiente') or {}
    print("  ambiente abertura:", {k:amb.get(k) for k in ('url','tela','janela','dpr','plataforma','idioma','memoria')})
    # batidas timeline
    beats=[( (ts(r)-t0).total_seconds(), r.get('tipo'), r.get('motivo'), r.get('ms_desde_abertura')) for r in rs]
    # gaps
    prev=None
    gaps=[]
    for (sec,tipo,motivo,ms) in beats:
        if prev is not None and sec-prev>4:
            gaps.append((prev,sec,sec-prev))
        prev=sec
    print("  gap>4s:", gaps if gaps else "nenhum")
    # scripts
    for r in rs:
        for l in (r.get('linhas') or []):
            if '[scripts]' in l or '[globais]' in l:
                print("  ", l[:400])
    # versao reportada
    for r in rs:
        v=r.get('versoes') or r.get('arquivos') or (r.get('ambiente') or {}).get('versoes')
        if v: print("  VERSOES REPORTADAS:", json.dumps(v)[:400])
    # all tipos
    print("  tipos:", collections.Counter(r.get('tipo') for r in rs))
    # last 5 events
    evs=[]
    for r in rs:
        for l in (r.get('linhas') or []):
            evs.append((ts(r), l))
    print("  ULTIMOS 8 eventos registrados (linhas finais):")
    for t,l in evs[-8:]:
        print("   ", t.strftime('%H:%M:%S'), l[:220])
    # first lines of first record for context
    print("  1a linha:", (rs[0].get('linhas') or ['<vazio>'])[:1])
