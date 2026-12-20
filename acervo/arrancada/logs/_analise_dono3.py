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

print("CHAVES de um registro de batida:", sorted(rows[3].keys()))
print(json.dumps({k:v for k,v in rows[3].items() if k!='linhas'}, ensure_ascii=False)[:1200])

owner=[r for r in rows if ('Macintosh' in (r.get('_ua') or '') or 'iPhone' in (r.get('_ua') or ''))]
by=collections.OrderedDict()
for r in owner: by.setdefault(r.get('sessao'), []).append(r)

for s, rs in by.items():
    if s=='sem-id': continue
    rs=[r for r in rs if ts(r)]; rs.sort(key=ts)
    t0,t1=ts(rs[0]),ts(rs[-1])
    print("\n"+"#"*90)
    print(f"### {s} | linhas={len(rs)} | {t0.strftime('%H:%M:%S')}->{t1.strftime('%H:%M:%S')} UTC | dur={(t1-t0).total_seconds():.0f}s | {rs[0].get('_ua','')[:70]}")
    secs=[(ts(r)-t0).total_seconds() for r in rs]
    gaps=[(round(secs[i-1],1), round(secs[i],1), round(secs[i]-secs[i-1],1)) for i in range(1,len(secs)) if secs[i]-secs[i-1]>4]
    print("  GAPS>4s:", gaps if gaps else "nenhum")
    scripts=set(); globs=set(); builds=set()
    for r in rs:
        for l in (r.get('linhas') or []):
            if l.startswith('[scripts]') or '[scripts]' in l[:15]: scripts.add(l.strip())
            if '[globais]' in l[:15]: globs.add(l.strip())
            if '[build]' in l[:15]: builds.add(l.split('[build]')[1].strip()[:600])
    print("  SCRIPTS:", scripts)
    print("  GLOBAIS:", globs)
    print("  BUILD REPORTADO:", builds if builds else "não reportado")
    print("  amostra eventos (batida, ms, n linhas):", [(round(x,0), r.get('ms_desde_abertura'), len(r.get('linhas') or [])) for x,r in zip(secs,rs)][:3], '...')
    evs=[(ts(r),l) for r in rs for l in (r.get('linhas') or [])]
    print("  ULTIMOS 5:", *[f"{t.strftime('%H:%M:%S')} {l[:180]}" for t,l in evs[-5:]], sep="\n    ")
