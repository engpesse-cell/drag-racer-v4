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
print("### SESSOES DO DONO NA JANELA:", len(owner), "registros | janela", janela.isoformat(), "->", now.isoformat())
print()
for r in owner:
    amb = r.get('ambiente') or {}
    ls = r.get('linhas') or []
    print(f"--- {r['_t'].isoformat()} {r['_src']} sess={r.get('sessao')} tipo={r.get('tipo')} motivo={r.get('motivo')} ms={r.get('ms_desde_abertura')} enviados={r.get('enviados')}")
    if amb:
        print(f"    AMB url={amb.get('url')} plat={amb.get('plataforma')} tela={amb.get('tela')} janela={amb.get('janela')} dpr={amb.get('dpr')} toque={amb.get('toque')} quando={amb.get('quando')} idioma={amb.get('idioma')}")
    print(f"    linhas={len(ls)}")
    for l in ls:
        tag = l.split(']')[0] + ']' if ']' in l else l[:20]
        if tag in ('[scripts]', '[globais]', '[build]'):
            print("      * ", l[:1200])
    # non-script-repetitive events
    for l in ls:
        if l.startswith('+') and not any(k in l for k in ('[scripts]', '[globais]', '[build]')):
            print("        ", l[:260])
    print()
