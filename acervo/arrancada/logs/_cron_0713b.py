import json, glob, datetime as dt, collections

def pz(s):
    if not s: return None
    try: return dt.datetime.fromisoformat(s.replace('Z','+00:00'))
    except: return None

todos=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f):
        ln=ln.strip()
        if not ln: continue
        try: d=json.loads(ln)
        except: continue
        amb=d.get('ambiente') or {}
        t=pz(amb.get('quando')) or pz(d.get('_servidor_quando'))
        ua=amb.get('ua') or d.get('_ua') or ''
        todos.append((t, d.get('sessao'), 'DONO' if ('Macintosh' in ua or 'iPhone' in ua) else 'bot/outro', ua[:60], d.get('tipo')))

todos=[x for x in todos if x[0]]
todos.sort(key=lambda x:x[0])
print('total linhas:', len(todos))
print('min:', todos[0][0].isoformat())
print('max:', todos[-1][0].isoformat())
print('\n-- ultimas 12 linhas --')
for t in todos[-12:]:
    print(t[0].strftime('%m-%d %H:%M:%S'), t[1], t[2], t[4], t[3][:40])

donos=[x for x in todos if x[2]=='DONO']
print('\n-- ultimas 10 batidas DONO --')
for t in donos[-10:]:
    print(t[0].strftime('%m-%d %H:%M:%S'), t[1], t[4], t[3][:45])

# sessoes de dono: primeira/ultima
per=collections.defaultdict(list)
for t in donos: per[t[1]].append(t[0])
ult=sorted(per.items(), key=lambda kv: kv[1][-1])[-6:]
print('\n-- 6 ultimas sessoes DONO (ini->fim UTC) --')
for sid,ts in ult:
    print(sid, ts[0].strftime('%m-%d %H:%M:%S'), '->', ts[-1].strftime('%m-%d %H:%M:%S'), f'{(ts[-1]-ts[0]).total_seconds():.0f}s', len(ts),'batidas')
