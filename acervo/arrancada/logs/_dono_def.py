import json, glob, datetime, collections, re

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
        if d.get('_servidor_quando'):
            d['_t'] = datetime.datetime.fromisoformat(d['_servidor_quando'])
            rows.append(d)

own = [r for r in rows if 'Macintosh' in (r.get('_ua') or '') or 'iPhone' in (r.get('_ua') or '')]
order = []
for r in own:
    if r.get('sessao') not in order:
        order.append(r.get('sessao'))

def parse_ms(s):
    m = re.match(r'\+(\d+)ms', s.strip())
    return int(m.group(1)) if m else None

for s in order:
    ss = [r for r in own if r.get('sessao') == s]
    if s == 'sem-id':
        print("=" * 72)
        print("SESSAO sem-id  (batidas de abertura sem sessao; sem eventos, so contador)  linhas:", len(ss))
        for r in ss:
            print("   ", r['_t'].strftime('%H:%M:%S'), "motivo=", r.get('motivo'), "ua=", (r.get('_ua') or '')[:40], "amb=", (r.get('ambiente') or {}).get('tela'))
        continue
    print("=" * 72)
    first, last = ss[0]['_t'], ss[-1]['_t']
    print(f"SESSAO {s} | {first.strftime('%H:%M:%S')}->{last.strftime('%H:%M:%S')} UTC | {(last-first).total_seconds():.1f}s de calendario")
    op = [r for r in ss if r.get('tipo') != 'batida'][0]
    amb = op.get('ambiente') or {}
    print(f"  abertura: {amb.get('quando')} tela={amb.get('tela')} plataforma={amb.get('plataforma')} dpr={amb.get('dpr')} idioma={amb.get('idioma')}")
    # unique events keyed by string
    ev = {}
    for r in ss:
        for it in (r.get('linhas') or []):
            if isinstance(it, str) and it.strip().startswith('+') and it.strip() not in ev:
                ev[it.strip()] = r.get('ms_desde_abertura')
    evl = sorted(((parse_ms(k), k) for k in ev if parse_ms(k) is not None))
    # distinct non-event lines
    misc = set()
    for r in ss:
        for it in (r.get('linhas') or []):
            if isinstance(it, str) and not it.strip().startswith('+') and it.strip():
                misc.add(it.strip()[:180])
    print(f"  eventos unicos={len(evl)}  | primeira_batida_ms={ss[0].get('ms_desde_abertura')} ultima={ss[-1].get('ms_desde_abertura')}")
    # batidas: client ms series and gaps
    ms = sorted(set(r.get('ms_desde_abertura') for r in ss if isinstance(r.get('ms_desde_abertura'), (int, float))))
    gaps = [(ms[i-1], ms[i], ms[i]-ms[i-1]) for i in range(1, len(ms)) if ms[i]-ms[i-1] > 4000]
    print("  BURACOS entre batidas >4s (relogio cliente):")
    if not gaps:
        print("     nenhum")
    for a, b, g in gaps:
        # events nearest
        near = [k for m, k in evl if a - 3000 <= (m or 0) <= b + 3000]
        print(f"     {a/1000:.1f}s -> {b/1000:.1f}s = {g/1000:.1f}s congelado | eventos na volta: {len(near)}")
        for k in near[-3:]:
            print("        ", k[:150])
    # scripts / globais / build distinct
    for it in sorted(misc):
        if '[scripts]' in it or '[globais]' in it or '[build]' in it:
            print("  ", it[:260])
    # build reported pretty
    for k in ev:
        if '[build]' in k:
            try:
                j = json.loads(k.split('[build]',1)[1])
                print("   build gerado=", j.get('gerado'), "index=", j['arquivos'].get('index.html'), "hub=", j['arquivos'].get('hub.js'), "jogo=", j['arquivos'].get('jogo.js'))
            except Exception:
                pass
            break
    errs = sorted(set(k for k in ev if '[erro]' in k or '[error]' in k))
    for e in errs:
        print("   ERRO:", e[:120])
    # last 5 events before death
    print("  ULTIMOS 5 eventos:")
    for m, k in evl[-5:]:
        print(f"    +{m}ms ({m/1000:.1f}s) {k[:180]}")
    print(f"  morreu em +{ms[-1]/1000:.1f}s ; ultimo evento em +{evl[-1][0]/1000:.1f}s (silencio final {(ms[-1]-evl[-1][0])/1000:.1f}s)")
