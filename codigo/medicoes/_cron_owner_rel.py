import json, re, datetime as dt

LOG = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
BRT = dt.timezone(dt.timedelta(hours=-3))
recs = [json.loads(l) for l in open(LOG) if l.strip()]
own = [r for r in recs if 'Macintosh' in r['_ua'] or 'iPhone' in r['_ua']]
g = {}
for r in own:
    g.setdefault(r['sessao'], []).append(r)

def ms(l):
    m = re.match(r'\+(\d+)ms', l)
    return int(m.group(1)) if m else 10**9

def short(e):
    t = re.search(r'\[(\w+)\]', e).group(1)
    a = re.search(r'alvo=([^|]{0,46})', e)
    alvo = a.group(1).strip() if a else ''
    mm = re.search(r'"(.*?)"', e)
    txt = mm.group(1)[:26] if mm else ''
    return f"{ms(e)//1000}s {t} {alvo[:34]}{(' ' + txt) if txt and txt not in alvo else ''}"

rows = []
for s, rs in g.items():
    if s == 'sem-id':
        continue
    rs.sort(key=lambda x: x['_servidor_quando'])
    ts = [dt.datetime.fromisoformat(r['_servidor_quando']).astimezone(BRT) for r in rs]
    if ts[-1] < dt.datetime.now(BRT) - dt.timedelta(hours=3):
        continue
    seen, st = [], set()
    for r in rs:
        for l in r.get('linhas', []):
            if l not in st:
                st.add(l); seen.append(l)
    seen.sort(key=ms)
    gaps = [(int((a - ts[0]).total_seconds()), round((b - a).total_seconds(), 1))
            for a, b in zip(ts, ts[1:]) if (b - a).total_seconds() > 4]
    odd = [x for x in gaps if not (9 <= x[1] <= 13 or 38 <= x[1] <= 47 or 52 <= x[1] <= 67)]
    tr = [int(re.search(r'de (\d+)ms', l).group(1)) for l in seen if '[TRAVA]' in l]
    ev = [l for l in seen if re.search(r'\[(click|touchend|pointerdown|pointerup|tela|keydown)\]', l)]
    sc = [l for l in seen if '[scripts]' in l]
    gl = [l for l in seen if '[globais]' in l]
    rows.append(dict(s=s, dev='iPhone' if 'iPhone' in rs[0]['_ua'] else 'Mac',
                     i=ts[0], f=ts[-1], dur=int((ts[-1] - ts[0]).total_seconds()),
                     n=len(rs), gaps=gaps, odd=odd, tr=tr, ev=ev, sc=sc, gl=gl,
                     fim_ms=max((r.get('ms_desde_abertura') or 0) for r in rs)))
rows.sort(key=lambda d: d['i'])
for d in rows:
    print(f"### {d['s']} · {d['dev']} · {d['i'].strftime('%H:%M:%S')}–{d['f'].strftime('%H:%M:%S')} BRT · {d['dur']}s · {d['n']} batidas · ms_final={d['fim_ms']}")
    print(f"  gaps>4s: {len(d['gaps'])} | fora da cadencia 10-13/38-47/52-67s: {d['odd'][:6] if d['odd'] else 'nenhum'}")
    print(f"  scripts: {d['sc'][0][:120] if d['sc'] else 'nao registrado'}")
    print(f"  globais: {d['gl'][0][:110] if d['gl'] else 'nao registrado'}")
    print(f"  TRAVA>={len(d['tr'])} tarefas longas, max={max(d['tr']) if d['tr'] else 0}ms")
    print('  ultimos:', ' | '.join(short(e) for e in d['ev'][-5:]))
    print()
