#!/usr/bin/env python3
import json, glob, datetime, collections, re

AGORA = datetime.datetime.now(datetime.timezone.utc)
JANELA = AGORA - datetime.timedelta(hours=3)

linhas = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, encoding='utf-8', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if ln:
                try: linhas.append(json.loads(ln))
                except Exception: pass

def ts(l):
    try: return datetime.datetime.fromisoformat(l.get('_servidor_quando') or '')
    except Exception: return None

sess = collections.defaultdict(list)
for l in linhas:
    ua = l.get('_ua') or ''
    au = (l.get('ambiente') or {}).get('ua') or ''
    if 'Macintosh' in ua or 'iPhone' in ua or 'Macintosh' in au or 'iPhone' in au:
        sess[l.get('sessao')].append(l)

real = json.load(open('/root/arrancada/versoes.json'))['arquivos']

sel = []
for s, ev in sess.items():
    ev.sort(key=lambda x: ts(x) or AGORA)
    t1 = ts(ev[-1])
    if t1 and t1 >= JANELA:
        sel.append((ts(ev[0]), s, ev))

sel.sort()
for t0, s, ev in sel:
    t1 = ts(ev[-1])
    n = len(ev)
    dur = (t1 - t0).total_seconds()
    ua = ev[-1].get('ambiente', {}).get('ua', '')[:60]
    print('=' * 90)
    print(f'SESSAO {s}  batidas={n}  inicio={t0.strftime("%H:%M:%S")}Z fim={t1.strftime("%H:%M:%S")}Z dur={dur:.0f}s ua={ua}')
    # gaps
    gaps = []
    for a, b in zip(ev, ev[1:]):
        d = (ts(b) - ts(a)).total_seconds()
        if d > 4:
            gaps.append(((ts(a) - t0).total_seconds(), d))
    print('GAPS>4s:', len(gaps), [(int(x), round(d, 1)) for x, d in gaps][:12])
    # scripts / globais / build from last record
    ult = ev[-1]
    for ln in (ult.get('linhas') or []):
        if '[scripts]' in ln or '[globais]' in ln or '[build]' in ln or '[tempo]' in ln:
            print('  LN:', ln[:300])
    # build compare
    bl = [ln for ln in (ult.get('linhas') or []) if '[build]' in ln]
    if bl:
        try:
            b = json.loads(bl[0].split('[build]', 1)[1].strip())
            dif = {k: (v, real.get(k)) for k, v in b.get('arquivos', {}).items() if real.get(k) != v}
            falt = [k for k in real if k not in b.get('arquivos', {})]
            print('  BUILD reportado gerado=', b.get('gerado'), 'diffs=', dif or 'nenhum', 'faltando=', falt or 'nenhum')
        except Exception as e:
            print('  BUILD parse err', e)
    # events: lines of the last record with click/pointer/tela
    evs = [ln for ln in (ult.get('linhas') or []) if re.search(r'\[(click|pointerdown|tela|keydown|toque|erro|error)\]', ln)]
    print('  ULTIMOS EVENTOS (ultima batida):')
    for ln in evs[-5:]:
        print('   ', ln[:180])
