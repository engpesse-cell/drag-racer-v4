import json, glob, datetime, collections
rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: rows.append(json.loads(ln))
        except Exception: pass
def ts(r):
    q=r.get('_servidor_quando')
    try: return datetime.datetime.fromisoformat(q.replace('Z','+00:00'))
    except Exception: return None
owner=[r for r in rows if ('Macintosh' in (r.get('_ua') or '') or 'iPhone' in (r.get('_ua') or '')) and r.get('sessao')!='sem-id']
by=collections.OrderedDict()
for r in owner: by.setdefault(r.get('sessao'), []).append(r)

cur=json.load(open('/root/arrancada/versoes.json'))
print("ATUAL versoes.json gerado:", cur['gerado'])
for s, rs in by.items():
    rs=[r for r in rs if ts(r)]; rs.sort(key=ts)
    t0,t1=ts(rs[0]),ts(rs[-1])
    # dedupe events preserving order, keep ms
    seen=[]; seen_set=set()
    for r in rs:
        for l in (r.get('linhas') or []):
            k=l.strip()
            if k not in seen_set:
                seen_set.add(k); seen.append(k)
    build=None
    for k in seen:
        if '[build]' in k: build=k
    print("\n"+"="*95)
    print(f"{s} | {t0.strftime('%H:%M:%S')}Z-{t1.strftime('%H:%M:%S')}Z | dur={(t1-t0).total_seconds():.0f}s | batidas={len(rs)} | ultimo_ms_cliente={rs[-1].get('ms_desde_abertura')}")
    print("  scripts:", [k for k in seen if '[scripts]' in k] or "AUSENTE (morreu antes do snapshot)")
    print("  globais:", [k for k in seen if '[globais]' in k] or "AUSENTE")
    if build:
        b=json.loads(build.split('[build]',1)[1].strip())
        diff={f:(hex_, cur['arquivos'].get(f)) for f,hex_ in b['arquivos'].items() if cur['arquivos'].get(f)!=hex_}
        missing=[f for f in cur['arquivos'] if f not in b['arquivos']]
        print(f"  build reportado gerado={b['gerado']}  hub={b['arquivos'].get('hub.js')} index={b['arquivos'].get('index.html')} log={b['arquivos'].get('log.js')}")
        print(f"  difere do atual: {diff or 'nenhum'} | ausentes no dele: {missing or 'nenhum'}")
    print("  ultimos 5 eventos:")
    for k in seen[-5:]: print("     ", k[:200])
