import json, collections
from datetime import datetime, timezone, timedelta

PATH = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
BRT = timezone(timedelta(hours=-3))
now = datetime.now(timezone.utc); cut = now - timedelta(hours=3)

def ts(o):
    s = o.get('_servidor_quando')
    if s:
        try: return datetime.fromisoformat(s.replace('Z','+00:00'))
        except Exception: pass
    a = (o.get('ambiente') or {}).get('quando')
    if a:
        try: return datetime.fromisoformat(a.replace('Z','+00:00'))
        except Exception: pass
    return None

def brt(d): return d.astimezone(BRT).strftime('%H:%M:%S')

recs=[]
raw_semid=[]
for line in open(PATH, encoding='utf-8'):
    line=line.strip()
    if not line: continue
    try: o=json.loads(line)
    except Exception: continue
    t=ts(o)
    if t is None: continue
    o['_t']=t
    ua=o.get('_ua') or (o.get('ambiente') or {}).get('ua') or ''
    if o.get('sessao')=='sem-id' and 'Macintosh' in ua: raw_semid.append(o)
    if 'Macintosh' in ua or 'iPhone' in ua: recs.append(o)

print('### sem-id (Mac UA) registros:')
for o in raw_semid:
    print('  BRT', brt(o['_t']), 'utc', o['_t'].strftime('%H:%M:%S'), '| tipo', o.get('tipo'), '| motivo', o.get('motivo'),
          '| ref', o.get('_referer'), '| ms', o.get('ms_desde_abertura'), '| ua', (o.get('_ua') or '')[:60], '| ambkeys', list((o.get('ambiente') or {}).keys())[:4], '| prova' if o.get('prova') else '')

sess=collections.OrderedDict()
for o in recs: sess.setdefault(o.get('sessao'), []).append(o)

for sid, rs in sess.items():
    rs.sort(key=lambda x: x['_t'])
    if rs[-1]['_t'] < cut: continue
    if sid=='sem-id': continue
    print('\n' + '#'*80)
    print('SESSAO', sid)
    # timeline of beats with ms
    beats=[r for r in rs if r.get('ms_desde_abertura') is not None]
    print('  n_registros=%d  n_com_ms=%d' % (len(rs), len(beats)))
    # cumulative lines length check
    lens=[(r['_t'], r.get('ms_desde_abertura'), len(r.get('linhas') or [])) for r in rs]
    print('  linhas/registro (t, ms, n):', [(brt(a),b,c) for a,b,c in lens][:4], '...', [(brt(a),b,c) for a,b,c in lens][-4:])
    # all lines with their ms
    lines=[]
    for r in rs:
        for ln in (r.get('linhas') or []):
            lines.append((r.get('ms_desde_abertura'), ln))
    uniq=[]
    seen=set()
    for ms,ln in lines:
        if ln in seen: continue
        seen.add(ln); uniq.append((ms,ln))
    print('  linhas unicas=%d' % len(uniq))
    ev=[(ms,ln) for ms,ln in uniq if any(k in ln for k in ('[click]','[pointerdown]','[touchend]','[touchstart]','[tela]','[log] gerado','[erro]','[build]','[init]','[tempo]','[globais]','[scripts]'))]
    print('  --- ULTIMOS 12 eventos/linhas (por ms) ---')
    for ms,ln in uniq[-12:]:
        print('    +%sms | %s' % (ms, ln[:200]))
    # gaps in beats
    print('  --- BURACOS entre batidas>4s (ms_desde_abertura) ---')
    prev=None
    for r in beats:
        if prev is not None:
            d=(r['_t']-prev['_t']).total_seconds()
            if d>4:
                print('    %.1fs entre +%sms e +%sms  (BRT %s->%s)' % (d, prev.get('ms_desde_abertura'), r.get('ms_desde_abertura'), brt(prev['_t']), brt(r['_t'])))
        prev=r
    # delta ms_desde_abertura vs wall
    dms=[r.get('ms_desde_abertura') for r in beats if r.get('ms_desde_abertura') is not None]
    print('  ms_desde_abertura: first %s last %s' % (dms[0], dms[-1]))
