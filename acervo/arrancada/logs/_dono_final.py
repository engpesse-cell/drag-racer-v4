import json, glob, datetime, collections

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

for s in order:
    ss = [r for r in own if r.get('sessao') == s]
    print("=" * 70)
    print(f"SESSAO {s} | {ss[0]['_t'].strftime('%H:%M:%S')}->{ss[-1]['_t'].strftime('%H:%M:%S')} UTC | {len(ss)} linhas")
    op = [r for r in ss if r.get('tipo') != 'batida']
    bat = [r for r in ss if r.get('tipo') == 'batida']
    for r in op:
        amb = r.get('ambiente') or {}
        print(f"  tipo={r.get('tipo')} quando={amb.get('quando')} tela={amb.get('tela')} plataforma={amb.get('plataforma')} dpr={amb.get('dpr')} memoria={amb.get('memoria')} idioma={amb.get('idioma')}")
    # ms series
    ms = sorted(set(r.get('ms_desde_abertura') for r in ss if isinstance(r.get('ms_desde_abertura'), (int, float))))
    print(f"  ms_desde_abertura: {ms[0]} -> {ms[-1]} ({ms[-1]/1000:.1f}s) | n_batidas_distintas={len(ms)}")
    gaps = []
    for i in range(1, len(ms)):
        g = ms[i] - ms[i-1]
        if g > 4000:
            gaps.append(f"{ms[i-1]/1000:.0f}s->{ms[i]/1000:.0f}s ({g/1000:.1f}s)")
    print("  BURACOS>4s (relogio do cliente):", "; ".join(gaps) if gaps else "nenhum")
    srv = [r['_t'] for r in bat]
    sg = []
    for i in range(1, len(srv)):
        g = (srv[i]-srv[i-1]).total_seconds()
        if g > 4:
            sg.append(f"{srv[i-1].strftime('%H:%M:%S')}->{srv[i].strftime('%H:%M:%S')} ({g:.1f}s)")
    print("  BURACOS>4s (servidor):", "; ".join(sg) if sg else "nenhum")
    # distinct scripts / globais / build
    sc, gl, bu = set(), set(), set()
    for r in ss:
        for it in (r.get('linhas') or []):
            if not isinstance(it, str):
                continue
            if '[scripts]' in it:
                sc.add(it.split('[scripts]',1)[1].strip())
            elif '[globais]' in it:
                gl.add(it.split('[globais]',1)[1].strip())
            elif '[build]' in it:
                bu.add(it.split('[build]',1)[1].strip())
    print("  scripts:", " || ".join(sc) if sc else "(sem linha [scripts])")
    print("  globais:", " || ".join(gl) if gl else "(sem linha [globais])")
    for b in bu:
        try:
            j = json.loads(b)
            print(f"  build reportado: gerado={j.get('gerado')} index={j.get('arquivos',{}).get('index.html')} jogo={j.get('arquivos',{}).get('jogo.js')} hub={j.get('arquivos',{}).get('hub.js')}")
        except Exception:
            print("  build:", b[:300])
    # errors distinct
    errs = collections.Counter()
    for r in ss:
        for it in (r.get('linhas') or []):
            if isinstance(it, str) and ('[erro]' in it or '[error]' in it):
                errs[it.strip()[:160]] += 1
    if errs:
        for e, n in errs.most_common(4):
            print(f"  ERRO x{n}: {e}")
    # all events timeline (compact, dedup)
    ev = []
    for r in ss:
        for it in (r.get('linhas') or []):
            if isinstance(it, str) and it.startswith('+'):
                ev.append(it.strip())
    # dedupe consecutive duplicates
    dd = []
    for e in ev:
        if not dd or dd[-1] != e:
            dd.append(e)
    print(f"  eventos totais={len(ev)} unicos_consec={len(dd)}")
    for e in dd[-6:]:
        print("   LAST:", e[:200])
