import json, glob, datetime, collections, os

rows = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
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
        d['_t'] = datetime.datetime.fromisoformat(ts)
        rows.append(d)

def is_owner(d):
    ua = d.get('_ua') or ''
    return 'Macintosh' in ua or 'iPhone' in ua

own = [r for r in rows if is_owner(r)]
sess_names = []
for r in own:
    s = r.get('sessao')
    if s not in sess_names:
        sess_names.append(s)

for s in sess_names:
    ss = [r for r in own if r.get('sessao') == s]
    print("=" * 78)
    print(f"SESSAO {s}  |  {len(ss)} linhas  |  {ss[0]['_t'].isoformat()} -> {ss[-1]['_t'].isoformat()}")
    print("  server dur:", round((ss[-1]['_t'] - ss[0]['_t']).total_seconds(), 1), "s")
    tipos = collections.Counter(r.get('tipo') for r in ss)
    print("  tipos:", dict(tipos))
    motivos = collections.Counter(r.get('motivo') for r in ss if r.get('tipo') == 'batida')
    print("  motivos batida:", dict(motivos))

    # abertura info
    for r in ss:
        if r.get('tipo') != 'batida':
            amb = r.get('ambiente') or {}
            print(f"  ABERTURA {r.get('tipo')}: url={amb.get('url')} tela={amb.get('tela')} plataforma={amb.get('plataforma')} dpr={amb.get('dpr')} quando={amb.get('quando')}")
            print(f"    _referer={r.get('_referer')} _ip={r.get('_ip')}")

    # ms_desde_abertura sequence
    ms = [(r.get('ms_desde_abertura'), r) for r in ss if isinstance(r.get('ms_desde_abertura'), (int, float))]
    if ms:
        vals = sorted(set(m for m, _ in ms))
        print("  ms span:", vals[0], "->", vals[-1], "=", round(vals[-1]/1000, 1), "s")
        gaps = []
        for i in range(1, len(vals)):
            g = vals[i] - vals[i-1]
            if g > 4000:
                gaps.append((vals[i-1], vals[i], g))
        print("  BURACOS >4s:", gaps if gaps else "nenhum")
        # also gaps using server time between consecutive batidas
        srv = [r['_t'] for r in ss if r.get('tipo') == 'batida']
        sgap = []
        for i in range(1, len(srv)):
            g = (srv[i] - srv[i-1]).total_seconds()
            if g > 4:
                sgap.append((srv[i-1].strftime('%H:%M:%S'), srv[i].strftime('%H:%M:%S'), round(g,1)))
        print("  BURACOS servidor >4s:", sgap if sgap else "nenhum")
        # cadence of batidas
        if len(srv) >= 3:
            d = [(srv[i]-srv[i-1]).total_seconds() for i in range(1, len(srv))]
            d.sort()
            print(f"  cadencia servidor: min={d[0]:.2f} mediana={d[len(d)//2]:.2f} max={d[-1]:.2f}")

    # linhas field content
    for r in ss:
        L = r.get('linhas') or []
        for item in L:
            if isinstance(item, str) and ('[scripts]' in item or '[globais]' in item):
                print(f"  ms={r.get('ms_desde_abertura')} >>> {item}")
    # any errors
    for r in ss:
        L = r.get('linhas') or []
        for item in L:
            if isinstance(item, str) and ('erro' in item.lower() or 'error' in item.lower() or 'fail' in item.lower()):
                print(f"  ms={r.get('ms_desde_abertura')} ERR >>> {item}")

    # last 5 events across all lines in order
    events = []
    for r in ss:
        for item in (r.get('linhas') or []):
            if isinstance(item, str) and item.startswith('+'):
                events.append((r.get('ms_desde_abertura'), item))
    # dedupe consecutive
    print("  --- ultimos eventos (por ms do registro) ---")
    for m, e in events[-8:]:
        print(f"   ms={m} {e[:220]}")
    print()
