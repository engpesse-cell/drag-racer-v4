import json, glob, datetime, collections

rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for line in open(f, encoding='utf-8', errors='replace'):
        line=line.strip()
        if not line: continue
        try: d=json.loads(line)
        except: continue
        rows.append(d)
def ua(r): return (r.get('_ua') or (r.get('ambiente') or {}).get('ua') or '')
def ts(r):
    t=r.get('_servidor_quando') or (r.get('ambiente') or {}).get('quando')
    try: return datetime.datetime.fromisoformat(t.replace('Z','+00:00'))
    except: return None

print("=== contagem por hora (UTC) / por UA (owner) ===")
c=collections.Counter()
for r in rows:
    t=ts(r)
    if not t: continue
    u=ua(r)
    tag='DONO-mac' if 'Macintosh' in u else ('DONO-iphone' if 'iPhone' in u else 'outro')
    if 'Version/27.2' in u: tag+='-27.2'
    elif 'Version/18.5' in u: tag+='-18.5'
    c[(t.strftime('%m-%d %H'), tag)]+=1
for (h,tag),n in sorted(c.items()):
    if h >= '11-18 00' or tag.startswith('DONO'):
        print(f"{h}h  {tag:22s} {n}")

print("\n=== ultimas 6 sessoes dono (qualquer UA mac/iphone), com detalhes ===")
o=[r for r in rows if ('Macintosh' in ua(r) or 'iPhone' in ua(r))]
sess=collections.defaultdict(list)
for r in o:
    if ts(r): sess[r.get('sessao')].append(r)
ordem=sorted(sess.items(), key=lambda kv: min(ts(r) for r in kv[1]))[-6:]
for s,evs in ordem:
    evs.sort(key=lambda r: ts(r))
    print(f"{s} | {ts(evs[0]).isoformat()} -> {ts(evs[-1]).isoformat()} | {len(evs)} batidas | {ua(evs[0])[:60]}")
