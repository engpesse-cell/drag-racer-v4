import json, collections
from datetime import datetime, timezone, timedelta

PATH = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
OWNER = ('Macintosh', 'iPhone')
now = datetime.now(timezone.utc)
cut = now - timedelta(hours=3)

def ts(o):
    s = o.get('_servidor_quando')
    if s:
        try:
            return datetime.fromisoformat(s.replace('Z', '+00:00'))
        except Exception:
            pass
    a = (o.get('ambiente') or {}).get('quando')
    if a:
        try:
            return datetime.fromisoformat(a.replace('Z', '+00:00'))
        except Exception:
            pass
    return None

recs = []
for line in open(PATH, encoding='utf-8'):
    line = line.strip()
    if not line:
        continue
    try:
        o = json.loads(line)
    except Exception:
        continue
    ua = o.get('_ua') or (o.get('ambiente') or {}).get('ua') or ''
    if not any(k in ua for k in OWNER):
        continue
    t = ts(o)
    if t is None:
        continue
    o['_t'] = t
    recs.append(o)

print('AGORA UTC:', now.isoformat(), '| CORTE 3h:', cut.isoformat())
sessions = collections.OrderedDict()
for o in recs:
    sessions.setdefault(o.get('sessao'), []).append(o)

new = []
for sid, rs in sessions.items():
    rs.sort(key=lambda x: x['_t'])
    t1, t2 = rs[0]['_t'], rs[-1]['_t']
    if t2 < cut:      # sessao inteira antes da janela
        continue
    new.append((sid, rs))

print('sessoes do dono no arquivo:', len(sessions), '| dentro/encostando na janela 3h:', len(new))
for sid, rs in sessions.items():
    print('  ', sid, rs[0]['_t'].strftime('%H:%M:%S'), '->', rs[-1]['_t'].strftime('%H:%M:%S'), 'n=%d' % len(rs),
          (rs[0].get('_ua') or '')[:0] or '', 'UAver=' + ('Safari/27.2' if '27.2' in (rs[0].get('_ua') or '') else 'Safari/18.5' if '18.5' in (rs[0].get('_ua') or '') else '?'))
