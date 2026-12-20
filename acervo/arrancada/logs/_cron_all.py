import json, glob, datetime, collections

CUT = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=3)
files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
all_s = collections.OrderedDict()
for f in files:
    for line in open(f, encoding='utf-8', errors='replace'):
        line=line.strip()
        if not line: continue
        try: r=json.loads(line)
        except: continue
        t = r.get('_servidor_quando') or r.get('ambiente',{}).get('quando')
        if not t: continue
        try: ts = datetime.datetime.fromisoformat(t.replace('Z','+00:00'))
        except Exception: continue
        if ts < CUT: continue
        ua = (r.get('_ua') or r.get('ambiente',{}).get('ua') or '')
        key = r.get('sessao')
        d = all_s.setdefault(key, {'uas':set(),'n':0,'first':ts,'last':ts,'tipos':collections.Counter()})
        d['uas'].add(ua[:60]); d['n']+=1; d['tipos'][r.get('tipo')]+=1
        d['first']=min(d['first'],ts); d['last']=max(d['last'],ts)

print("TODAS as sessoes na janela (UTC %s -> agora):" % CUT.isoformat())
for k,d in all_s.items():
    print(f"{k:18} n={d['n']:4} {d['first'].strftime('%H:%M:%S')}->{d['last'].strftime('%H:%M:%S')} "
          f"(dur {(d['last']-d['first']).total_seconds():.0f}s) {dict(d['tipos'])} UA={list(d['uas'])[0][:55]}")
