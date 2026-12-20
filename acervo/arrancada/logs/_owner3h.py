import json, glob, datetime as dt

CUT = dt.datetime(2026,11,17,21,0,32, tzinfo=dt.timezone.utc)  # últimas 3h
rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: d=json.loads(ln)
        except: continue
        ua=d.get('_ua') or d.get('ambiente',{}).get('ua','')
        if not ('Macintosh' in ua or 'iPhone' in ua): continue
        ts=None
        for k in ('_servidor_quando',):
            q=d.get(k)
            if q:
                try: ts=dt.datetime.fromisoformat(q); break
                except: pass
        if ts is None: continue
        if ts.tzinfo is None: ts=ts.replace(tzinfo=dt.timezone.utc)
        if ts<CUT: continue
        d['_t']=ts; d['_ua']=ua
        rows.append(d)

print("OWNER ROWS IN WINDOW:", len(rows))
sess={}; order=[]
for d in sorted(rows, key=lambda x:x['_t']):
    s=d.get('sessao') or 'sem-id'
    if s not in sess: sess[s]={'rows':[]}; order.append(s)
    sess[s]['rows'].append(d)

for s in order:
    rs=sess[s]['rows']
    t0=rs[0]['_t']; t1=rs[-1]['_t']
    print("\n==== SESSÃO", s, "|", rs[0]['_ua'][:55])
    print("  batidas:", len(rs), "| abre:", t0.strftime('%H:%M:%S'), "Z | ultima:", t1.strftime('%H:%M:%S'), "Z | dur:", round((t1-t0).total_seconds(),1), "s")
    print("  tipos:", sorted(set(str((r.get('tipo'),r.get('motivo'))) for r in rs)))
    print("  ms_desde_abertura max:", max([r.get('ms_desde_abertura') or 0 for r in rs]))
    prev=None; gaps=[]
    for r in rs:
        if prev is not None and not (r['_t']==prev):
            g=(r['_t']-prev).total_seconds()
            if g>4: gaps.append(("s%.1f desde abertura do buraco" % (prev-t0).total_seconds(), "buraco %.1fs" % g))
        prev=r['_t']
    print("  buracos>4s:", gaps if gaps else "nenhum")
    all_l=[]
    for r in rs: all_l.extend(r.get('linhas') or [])
    seen=set(); uniq=[]
    for l in all_l:
        if l not in seen: seen.add(l); uniq.append(l)
    for kw in ('[scripts]','[globais]','[tempo]','[init] log iniciado'):
        for l in uniq:
            if kw in l: print("   ", l[:250]); break
    for l in uniq:
        if '[build]' in l: print("   BUILD:", l[:520]); break
    ev=[l for l in uniq if any(k in l for k in ('[click]','[tela]','[toque]','[erro]','[TRAVA]'))]
    print("  eventos cliques/telas(toques):", len([l for l in uniq if any(k in l for k in ('[click]','[tela]','[toque]'))]))
    print("  5 ultimos eventos:")
    for l in ev[-5:]: print("     ", l[:240])
