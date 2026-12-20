import json,re,collections,datetime as dt
P='/root/arrancada/logs/acessos-2026-11-17.jsonl'
def pt(s):
    s=s.replace('Z','+00:00'); d=dt.datetime.fromisoformat(s)
    return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)
S=collections.defaultdict(list)
for l in open(P):
    try: d=json.loads(l)
    except: continue
    ua=d.get('_ua') or ''
    if 'Macintosh' in ua or 'iPhone' in ua: S[d['sessao']].append(d)
for sid,v in sorted(S.items(), key=lambda kv: kv[1][0].get('_servidor_quando')):
    v.sort(key=lambda x:x.get('_servidor_quando'))
    ips=collections.Counter(x.get('_ip') for x in v)
    amb=(v[0].get('ambiente') or {})
    ua=v[0].get('_ua')
    dev=('iPhone' if 'iPhone' in (ua or '') else 'Mac' if 'Macintosh' in (ua or '') else '?')
    print(f'{sid:17s} {dev:6s} {v[0]["_servidor_quando"][11:19]} n={len(v):4d} ip={dict(ips)} tela={amb.get("tela")} dpr={amb.get("dpr")} uav={re.search(r"Version/([0-9.]+)",ua or "").group(1) if re.search(r"Version/([0-9.]+)",ua or "") else "-"} plataf={amb.get("plataforma")}')
