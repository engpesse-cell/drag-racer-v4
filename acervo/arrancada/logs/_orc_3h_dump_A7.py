import json, glob, datetime, collections

now = datetime.datetime(2026, 11, 18, 0, 19, 0, tzinfo=datetime.timezone.utc)
janela = now - datetime.timedelta(hours=3)

rows = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, encoding='utf-8', errors='replace') as fh:
        for i, ln in enumerate(fh):
            ln = ln.strip()
            if not ln:
                continue
            try:
                d = json.loads(ln)
            except Exception:
                continue
            ts = d.get('_servidor_quando')
            if not ts:
                continue
            try:
                t = datetime.datetime.fromisoformat(ts.replace('Z', '+00:00'))
            except Exception:
                continue
            d['_t'] = t
            d['_arquivo'] = f.split('/')[-1]
            d['_linha'] = i + 1
            rows.append(d)

def ua(r):
    return r.get('_ua') or (r.get('ambiente') or {}).get('ua', '') or ''

owner = [r for r in rows if ('Macintosh' in ua(r) or 'iPhone' in ua(r))]
print("OWNER TOTAL (arquivo inteiro):", len(owner))
print("OWNER NA JANELA:", len([r for r in owner if r['_t'] >= janela]))
print()

for r in sorted(owner, key=lambda x: x['_t']):
    amb = r.get('ambiente') or {}
    print("=" * 100)
    print(f"{r['_t'].isoformat()} | {r['_arquivo']}:{r['_linha']} | sessao={r.get('sessao')} tipo={r.get('tipo')} motivo={r.get('motivo')} ms={r.get('ms_desde_abertura')}")
    if amb:
        print("  AMB:", json.dumps(amb, ensure_ascii=False))
    print(f"  ua={ua(r)[:120]}")
    print(f"  ip={r.get('_ip')} ref={r.get('_referer')}")
    ls = r.get('linhas') or []
    print(f"  linhas({len(ls)}):")
    for l in ls:
        print("    |", l)
    extra = {k: v for k, v in r.items() if k not in ('ambiente','linhas','_ua','_ip','_referer','_servidor_quando','_t','_arquivo','_linha','sessao','tipo','motivo','ms_desde_abertura','enviados')}
    if extra:
        print("  EXTRA:", json.dumps(extra, ensure_ascii=False)[:800])
