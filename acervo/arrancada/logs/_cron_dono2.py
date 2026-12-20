import json, collections, re
from datetime import datetime, timezone, timedelta

PATH = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
OWNER = ('Macintosh', 'iPhone')
now = datetime.now(timezone.utc)
cut = now - timedelta(hours=3)
BRT = timezone(timedelta(hours=-3))

def ts(o):
    s = o.get('_servidor_quando')
    if s:
        try: return datetime.fromisoformat(s.replace('Z', '+00:00'))
        except Exception: pass
    a = (o.get('ambiente') or {}).get('quando')
    if a:
        try: return datetime.fromisoformat(a.replace('Z', '+00:00'))
        except Exception: pass
    return None

def brt(d):
    return d.astimezone(BRT).strftime('%H:%M:%S')

recs = []
for line in open(PATH, encoding='utf-8'):
    line = line.strip()
    if not line: continue
    try: o = json.loads(line)
    except Exception: continue
    ua = o.get('_ua') or (o.get('ambiente') or {}).get('ua') or ''
    if not any(k in ua for k in OWNER): continue
    t = ts(o)
    if t is None: continue
    o['_t'] = t
    recs.append(o)

sessions = collections.OrderedDict()
for o in recs:
    sessions.setdefault(o.get('sessao'), []).append(o)

for sid, rs in sessions.items():
    rs.sort(key=lambda x: x['_t'])
    t1, t2 = rs[0]['_t'], rs[-1]['_t']
    if t2 < cut: continue
    beats = [r for r in rs if (r.get('tipo') or '').startswith('batida') or r.get('motivo') in ('batida', 'abertura')]
    evs   = [r for r in rs if r.get('motivo') not in ('batida', 'abertura')]
    amb = rs[-1].get('ambiente') or {}
    ua = amb.get('ua') or rs[-1].get('_ua')
    print('=' * 78)
    print('SESSAO', sid, '| n=%d' % len(rs), '| beats=%d evs=%d' % (len(beats), len(evs)))
    print('UA:', ua)
    print('ip:', rs[0].get('_ip'), '| tela', amb.get('tela'), '| janela', amb.get('janela'), '| dpr', amb.get('dpr'), '| toque', amb.get('toque'), '| plataforma', amb.get('plataforma'))
    print('ABERTURA BRT %s UTC %s  -> LAST BRT %s UTC %s' % (brt(t1), t1.strftime('%H:%M:%S'), brt(t2), t2.strftime('%H:%M:%S')))
    print('DURACAO %.0f s | ms_desde_abertura last=%s' % ((t2 - t1).total_seconds(), rs[-1].get('ms_desde_abertura')))
    # beats timeline + gaps
    prev = None
    gaps = []
    for r in beats:
        t = r['_t']
        if prev is not None:
            d = (t - prev['_t']).total_seconds()
            if d > 4: gaps.append((prev['_t'], t, d))
        prev = r
    if gaps:
        for g0, g1, d in gaps:
            print('  BURACO %.1fs  de %s -> %s  (ms_desde_abertura %s -> %s)' % (
                d, brt(g0), brt(g1),
                [x.get('ms_desde_abertura') for x in beats if x['_t'] == g0][0],
                [x.get('ms_desde_abertura') for x in beats if x['_t'] == g1][0]))
    else:
        print('  sem buraco >4s')
    # total beats span
    print('  beats: first BRT %s last BRT %s (%.0fs)' % (brt(beats[0]['_t']) if beats else '-', brt(beats[-1]['_t']) if beats else '-',
          (beats[-1]['_t'] - beats[0]['_t']).total_seconds() if beats else 0))
    # key lines
    allines = []
    for r in rs:
        for ln in (r.get('linhas') or []):
            allines.append(ln)
    sc = [l for l in allines if '[scripts]' in l]
    gl = [l for l in allines if '[globais]' in l]
    bd = [l for l in allines if '[build]' in l]
    tv = [l for l in allines if '[tela]' in l]
    er = [l for l in allines if any(k in l.lower() for k in ('erro', 'error', 'exception', 'falha', 'uncaught'))]
    print('  SCRIPTS:')
    for l in dict.fromkeys(sc): print('    ', l)
    print('  GLOBAIS:')
    for l in dict.fromkeys(gl): print('    ', l)
    print('  BUILD(reportado no navegador):')
    for l in dict.fromkeys(bd): print('    ', l[:600])
    print('  TELAS:', [l.split('[tela]')[-1].strip() for l in dict.fromkeys(tv)])
    print('  ERROS:', er[:6] if er else 'nenhum')
    print('  URLS:', list(dict.fromkeys([(r.get('ambiente') or {}).get('url') for r in rs])))
    print('  ULTIMOS EVENTOS:')
    for r in evs[-8:]:
        print('     BRT %s +%sms %s | %s' % (brt(r['_t']), r.get('ms_desde_abertura'), r.get('motivo'), (r.get('linhas') or [])[-1:] ))
    print('  ULTIMAS LINHAS (qualquer tipo):')
    for l in allines[-6:]:
        print('     ', l[:220])
