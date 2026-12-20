import json, re, datetime as dt

LOG = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
recs = [json.loads(l) for l in open(LOG) if l.strip()]
own = [r for r in recs if 'Macintosh' in r['_ua'] or 'iPhone' in r['_ua']]
now = dt.datetime.now(dt.timezone.utc)
cut = now - dt.timedelta(hours=3)

g = {}
for r in own:
    g.setdefault(r['sessao'], []).append(r)

def ms(l):
    m = re.match(r'\+(\d+)ms', l)
    return int(m.group(1)) if m else 10**9

rows = []
for s, rs in g.items():
    rs.sort(key=lambda x: x['_servidor_quando'])
    ts = [dt.datetime.fromisoformat(r['_servidor_quando']) for r in rs]
    if ts[-1] < cut:
        continue
    lines, seen = [], set()
    for r in rs:
        for l in r.get('linhas', []):
            if l not in seen:
                seen.add(l); lines.append(l)
    lines.sort(key=ms)
    gaps = [(int((a - ts[0]).total_seconds()), round((b - a).total_seconds(), 1))
            for a, b in zip(ts, ts[1:]) if (b - a).total_seconds() > 4]
    travas = [int(re.search(r'de (\d+)ms', l).group(1)) for l in lines if '[TRAVA]' in l]
    ev = [l for l in lines if re.search(r'\[(click|touchend|pointerdown|pointerup|tela|keydown)\]', l)]
    last_ev_ms = ms(ev[-1]) if ev else None
    rows.append(dict(s=s, dev='iPhone' if 'iPhone' in rs[0]['_ua'] else 'Mac',
                     ini=ts[0], fim=ts[-1], dur=int((ts[-1] - ts[0]).total_seconds()),
                     n=len(rs), gaps=gaps, travas=travas, ev=ev,
                     max_trava=max(travas) if travas else 0,
                     gap_max=max([g[1] for g in gaps], default=0),
                     final=max((r.get('ms_desde_abertura') or 0) for r in rs),
                     last_ev_ms=last_ev_ms, amb=rs[0].get('ambiente', {})))

rows.sort(key=lambda d: d['ini'])
print(f"AGORA {now.strftime('%H:%M:%S')}Z | janela desde {cut.strftime('%H:%M:%S')}Z | {len(rows)} sessoes")
for d in rows:
    e = d['ev'][-1] if d['ev'] else '(nenhum)'
    tag = re.search(r'\[(\w+)\]', e).group(1) if d['ev'] else '-'
    alvo = ''
    m = re.search(r'alvo=([^|]{0,60})', e)
    if m: alvo = m.group(1).strip()
    print(f"{d['s']:16s} {d['dev']:6s} {d['ini'].strftime('%H:%M:%S')}->{d['fim'].strftime('%H:%M:%S')} "
          f"{d['dur']:5d}s bat={d['n']:4d} ms_final={d['final']:7d} ult_evento={d['last_ev_ms']} "
          f"[{tag}] {alvo[:45]} | maxTRAVA={d['max_trava']}ms nTRAVA={len(d['travas'])} "
          f"gapmax={d['gap_max']}s ngaps={len(d['gaps'])} | mors={d['final']-(d['last_ev_ms'] or 0)}ms")
print()
print('== GAPS detalhados das sessoes com gap>4s (fora padrao 10-12/40-45/55-65):')
for d in rows:
    odd = [g for g in d['gaps'] if not (9 <= g[1] <= 13 or 38 <= g[1] <= 46 or 53 <= g[1] <= 66)]
    if odd:
        print(f"{d['s']} {d['dev']}: {odd[:12]}")
