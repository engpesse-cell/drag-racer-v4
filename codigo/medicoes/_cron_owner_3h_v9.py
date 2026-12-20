#!/usr/bin/env python3
import json, sys, datetime, glob, collections, re

files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))

def parse(ts):
    try:
        return datetime.datetime.fromisoformat(ts.replace('Z','+00:00'))
    except Exception:
        return None

records = []
for f in files:
    with open(f, 'r', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if not ln.startswith('{'):
                continue
            try:
                d = json.loads(ln)
            except Exception:
                continue
            t = parse(d.get('_servidor_quando') or '')
            if not t:
                continue
            d['_t'] = t
            records.append(d)

records.sort(key=lambda r: r['_t'])
now = records[-1]['_t']
corte = now - datetime.timedelta(hours=3)

def is_owner(r):
    ua = r.get('_ua') or ''
    return 'Macintosh' in ua or 'iPhone' in ua

win = [r for r in records if r['_t'] >= corte and is_owner(r)]
print('janela UTC:', corte.isoformat(), '->', now.isoformat())
print('batidas do dono na janela:', len(win))

# agrupar por sessao
sessoes = collections.OrderedDict()
for r in win:
    sessoes.setdefault(r.get('sessao') or 'sem-id', []).append(r)

print('sessoes:', len(sessoes))
print()
for sid, rs in sessoes.items():
    rs.sort(key=lambda r: r['_t'])
    ua = rs[0].get('_ua','')
    tipo_ua = 'Mac' if 'Macintosh' in ua else ('iPhone' if 'iPhone' in ua else '?')
    t0, t1 = rs[0]['_t'], rs[-1]['_t']
    dur = (t1-t0).total_seconds()
    print('='*100)
    print(f'SESSAO {sid} | {tipo_ua} | batidas={len(rs)} | {t0.isoformat()} -> {t1.isoformat()} | dur={dur:.0f}s')
    print('   ua:', ua)
    print('   motivos:', collections.Counter(r.get('motivo') for r in rs))
    # buracos
    buracos = []
    for a,b in zip(rs, rs[1:]):
        g = (b['_t']-a['_t']).total_seconds()
        if g > 4:
            buracos.append(((b['_t']-t0).total_seconds(), g, a['_t'].isoformat(), b['_t'].isoformat()))
    print(f'   buracos>4s: {len(buracos)}')
    for b in buracos[:10]:
        print(f'     seg {b[0]:.0f} gap {b[1]:.1f}s  ({b[2]} -> {b[3]})')
    # scripts e globais
    scripts = [l for r in rs for l in (r.get('linhas') or []) if str(l).startswith('[scripts]')]
    globais = [l for r in rs for l in (r.get('linhas') or []) if str(l).startswith('[globais]')]
    print('   [scripts] distintas:', len(set(scripts)))
    for s in dict.fromkeys(scripts):
        print('     ', s[:400])
    print('   [globais]:', (dict.fromkeys(globais).__next__() if globais else 'NENHUMA')[:400] if isinstance((next(dict.fromkeys(globais), '') ), str) else globais)
    # eventos
    ev = [l for r in rs for l in (r.get('linhas') or []) if not str(l).startswith('[scripts]') and not str(l).startswith('[globais]')]
    print(f'   linhas de evento total: {len(ev)} | ultimas 8:')
    for l in ev[-8:]:
        print('     ', str(l)[:300])
    # ambiente
    amb = {}
    for r in rs:
        if r.get('ambiente'): amb.update(r['ambiente'])
    print('   ambiente final:', json.dumps(amb, ensure_ascii=False)[:600])
