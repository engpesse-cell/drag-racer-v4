import json, datetime, collections

CUT = datetime.datetime(2026,11,17,3,55,0, tzinfo=datetime.timezone.utc)  # 04:55 CET = ultimas 3h
def ts(s):
    return datetime.datetime.fromisoformat(s)

rows=[]
with open('/root/arrancada/logs/acessos-2026-11-17.jsonl') as f:
    for i,l in enumerate(f,1):
        l=l.strip()
        if not l: continue
        try: d=json.loads(l)
        except Exception: continue
        ua=d.get('_ua') or ''
        if 'Macintosh' not in ua and 'iPhone' not in ua: continue
        q=d.get('_servidor_quando')
        if not q: continue
        d['_t']=ts(q); d['_ln']=i
        d['_ver']=(ua.split('Version/')[-1].split(' ')[0] if 'Version/' in ua else '?')
        rows.append(d)

rows.sort(key=lambda d:d['_t'])
inwin=[d for d in rows if d['_t']>=CUT]
print("TOTAL owner beats (arquivo todo):", len(rows))
print("OWNER beats na janela (>=03:55 UTC):", len(inwin))
print("primeira owner global:", rows[0]['_t'] if rows else None, " ultima:", rows[-1]['_t'] if rows else None)
print()

byses=collections.OrderedDict()
for d in inwin:
    byses.setdefault(d.get('sessao'),[]).append(d)

for s,bs in byses.items():
    bs.sort(key=lambda d:d['_t'])
    print("="*90)
    print("SESSAO:", s, "| UA ver:", bs[0]['_ver'], "| owner beats:", len(bs))
    print("  inicio:", bs[0]['_t'].isoformat(), " fim:", bs[-1]['_t'].isoformat(),
          " dur:", round((bs[-1]['_t']-bs[0]['_t']).total_seconds(),1),"s")
    # gaps
    gaps=[]
    for a,b in zip(bs,bs[1:]):
        g=(b['_t']-a['_t']).total_seconds()
        if g>4: gaps.append((round((a['_t']-bs[0]['_t']).total_seconds(),1), round(g,1)))
    print("  GAPS >4s:", gaps if gaps else "nenhum")
    # motivos/eventos sequence
    print("  motivos:", collections.Counter([d.get('motivo') for d in bs]).most_common())
    # scripts/globais
    for d in bs:
        for ln in (d.get('linhas') or []):
            if isinstance(ln,str) and ('[scripts]' in ln or '[globais]' in ln):
                print("  %s | ms=%s | %s" % (d['_t'].strftime('%H:%M:%S'), d.get('ms_desde_abertura'), ln[:400]))
    print("  -- ULTIMOS 12 registros (linhas nao-batida ou eventos) --")
    evs=[]
    for d in bs:
        for ln in (d.get('linhas') or []):
            evs.append((d['_t'], d.get('motivo'), d.get('ms_desde_abertura'), ln))
    def isnoise(x):
        s=str(x)
        return s.startswith('[scripts]') or s.startswith('[globais]')
    evs=[e for e in evs if not isnoise(e[3])]
    for t,m,ms,ln in evs[-12:]:
        print("   %s ms=%-7s %-10s %s" % (t.strftime('%H:%M:%S'), ms, m, str(ln)[:300]))
    print("  -- batidas: motivo + enviados (ultimas 6) --")
    for d in bs[-6:]:
        print("   %s ms=%-7s %-10s env=%s amb_keys=%s" % (d['_t'].strftime('%H:%M:%S'), d.get('ms_desde_abertura'), d.get('motivo'), d.get('enviados'), list((d.get('ambiente') or {}).keys())[:8]))
print()
print("=== AMBIENTE / versoes reportadas (campo ambiente) ===")
seen=set()
for d in inwin:
    amb=d.get('ambiente') or {}
    if not amb: continue
    k=str(sorted(amb.items()))[:600]
    if k in seen: continue
    seen.add(k)
    print(d['_t'].strftime('%H:%M:%S'), d.get('sessao'), '->', json.dumps(amb, ensure_ascii=False)[:700])
