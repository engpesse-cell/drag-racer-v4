import json, glob, datetime
from collections import defaultdict

agora = datetime.datetime.now(datetime.timezone.utc)
corte = agora - datetime.timedelta(hours=3)

regs = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, errors='replace'):
        ln = ln.strip()
        if not ln: continue
        try: d = json.loads(ln)
        except Exception: continue
        ts = d.get('_servidor_quando') or d.get('ambiente', {}).get('quando')
        if not ts: continue
        try: d['_t'] = datetime.datetime.fromisoformat(ts.replace('Z','+00:00'))
        except Exception: continue
        regs.append(d)

jan = [r for r in regs if r['_t'] >= corte]

def ua_of(r):
    return r.get('_ua') or r.get('ambiente',{}).get('ua') or ''

donos = [r for r in jan if ('Macintosh' in ua_of(r) or 'iPhone' in ua_of(r))]

# carrier UA forward-fill for '_ua' missing entries? print raw anyway
print("registros dono na janela:", len(donos))
by = defaultdict(list)
for r in donos:
    by[r.get('sessao','?')].append(r)

for s, rs in sorted(by.items(), key=lambda kv: min(x['_t'] for x in kv[1])):
    rs.sort(key=lambda x: x['_t'])
    print("\n" + "="*90)
    print(f"SESSAO {s}  n={len(rs)}  {rs[0]['_t']:%Y-%m-%d %H:%M:%S}->{rs[-1]['_t']:%H:%M:%S} UTC")
    print("UA:", ua_of(rs[0]))
    for r in rs:
        a = r.get('ambiente', {})
        print(f"  {r['_t']:%H:%M:%S.%f}"[:-3], r.get('tipo'), r.get('motivo'), "ms=", r.get('ms_desde_abertura'),
              "| url=", (a.get('url') or '')[:60], "| plat=", a.get('plataforma'), "| tela=", a.get('tela'),
              "| ip=", r.get('_ip'))
        for l in (r.get('linhas') or []):
            print("        LINHA:", l[:400])
        for k in ('eventos','evento','cliques','acoes','app','versoes','versoes_reais','build','erros','dados'):
            if k in r and r[k] not in (None, [], {}, ''):
                print(f"        {k}:", json.dumps(r[k], ensure_ascii=False)[:1500])
        extra = {k:v for k,v in r.items() if k not in ('sessao','tipo','motivo','ms_desde_abertura','ambiente','linhas','_servidor_quando','_ip','_ua','_referer','_t','enviados')}
        if extra:
            print("        EXTRA:", json.dumps(extra, ensure_ascii=False)[:1200])
