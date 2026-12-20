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
            d['_src'] = f.split('/')[-1] + ':' + str(i + 1)
            rows.append(d)

def ua(r):
    return r.get('_ua') or (r.get('ambiente') or {}).get('ua', '') or ''

owner = [r for r in rows if ('Macintosh' in ua(r) or 'iPhone' in ua(r)) and r['_t'] >= janela]
owner.sort(key=lambda x: x['_t'])

# agrupa por sessao (ignora 'sem-id')
sess = collections.OrderedDict()
for r in owner:
    s = r.get('sessao') or 'sem-id'
    sess.setdefault(s, []).append(r)

for s, rs in sess.items():
    bt = [r for r in rs if r.get('tipo') == 'batida']
    ab = [r for r in rs if r.get('tipo') == 'abertura-principal']
    print("=" * 90)
    print(f"SESSAO {s} | registros={len(rs)} | arquivos={sorted({r['_src'].split(':')[0] for r in rs})}")
    print(f"  1a batida servidor: {rs[0]['_t'].isoformat()} ({rs[0]['_src']})")
    print(f"  ultima batida serv: {rs[-1]['_t'].isoformat()} ({rs[-1]['_src']})")
    if ab:
        a = ab[0]
        print(f"  abertura-principal: quando={a.get('ambiente',{}).get('quando')} url={a.get('ambiente',{}).get('url')} tela={a.get('ambiente',{}).get('tela')} dpr={a.get('ambiente',{}).get('dpr')} toque={a.get('ambiente',{}).get('toque')}")
    if bt:
        ms = [b.get('ms_desde_abertura') or 0 for b in bt]
        print(f"  batidas={len(bt)} ms_range={min(ms)}..{max(ms)} -> duracao~{(max(ms)-min(ms))/1000:.0f}s de relogio da pagina")
        # buracos no relogio do servidor
        gaps = []
        for a, b in zip(bt, bt[1:]):
            dt = (b['_t'] - a['_t']).total_seconds()
            dm = (b.get('ms_desde_abertura') or 0) - (a.get('ms_desde_abertura') or 0)
            if dt > 4:
                gaps.append((a.get('ms_desde_abertura'), b.get('ms_desde_abertura'), round(dt, 1), dm))
        print(f"  BURACOS >4s (ms_ini, ms_fim, wall, delta_ms): {gaps}")
        # tamanhos de linhas por batida
        print(f"  contagem de linhas por batida: {[len(b.get('linhas') or []) for b in bt]}")
        last = bt[-1]
        ls = last.get('linhas') or []
        print(f"  ULTIMA BATIDA ms={last.get('ms_desde_abertura')} enviados={last.get('enviados')} linhas={len(ls)}")
        for l in ls:
            print("      >", l[:400])
    print()
