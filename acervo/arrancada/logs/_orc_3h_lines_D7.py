import json, glob, datetime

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
            d['_src'] = f.split('/')[-1] + ':' + str(i + 1)
            rows.append(d)

def ua(r):
    return r.get('_ua') or (r.get('ambiente') or {}).get('ua', '') or ''

owner = [r for r in rows if ('Macintosh' in ua(r) or 'iPhone' in ua(r)) and r['_t'] >= janela]
owner.sort(key=lambda x: x['_t'])

alvo = ['smwla0mq45wln6', 'smwlcpjppalmsj', 'smwlcpo8dtq09y']
for sid in alvo:
    rs = [r for r in owner if r.get('sessao') == sid]
    print("#" * 95)
    print("SESSAO", sid, "registros:", len(rs))
    for r in rs:
        ls = r.get('linhas') or []
        print(f"-- {r['_t'].isoformat()} {r['_src']} tipo={r.get('tipo')} ms={r.get('ms_desde_abertura')} enviados={r.get('enviados')} n_linhas={len(ls)}")
        for j, l in enumerate(ls):
            print(f"   [{j}] {l!r}"[:600])
    print()

print("=" * 95)
print("REGS com sessao 'sem-id' na janela:")
for r in owner:
    if r.get('sessao') == 'sem-id':
        print(f"-- {r['_t'].isoformat()} {r['_src']} tipo={r.get('tipo')} motivo={r.get('motivo')} ua={ua(r)[:70]} ip={r.get('_ip')} ref={r.get('_referer')} amb={json.dumps(r.get('ambiente'), ensure_ascii=False)[:200]}")
