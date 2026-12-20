import json, glob, datetime, collections

NOW = datetime.datetime(2026,11,18,4,25,20, tzinfo=datetime.timezone.utc)
INI = NOW - datetime.timedelta(hours=3)

def parse(ts):
    return datetime.datetime.fromisoformat(ts.replace('Z','+00:00'))

rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for line in open(f, encoding='utf-8', errors='replace'):
        line=line.strip()
        if not line: continue
        try: d=json.loads(line)
        except: continue
        ts=d.get('_servidor_quando') or (d.get('ambiente') or {}).get('quando')
        if not ts: continue
        try: t=parse(ts)
        except: continue
        d['_t']=t
        rows.append(d)

inwin=[r for r in rows if r['_t']>=INI]
print("total linhas:", len(rows), "| na janela 3h:", len(inwin))

def ua(r):
    return (r.get('_ua') or (r.get('ambiente') or {}).get('ua') or '')

owner=[r for r in inwin if ('Macintosh' in ua(r) or 'iPhone' in ua(r))]
print("linhas do dono na janela:", len(owner))

sess=collections.defaultdict(list)
for r in owner:
    sess[r.get('sessao')].append(r)

print("\n=== SESSOES DO DONO (janela) ===")
for s, evs in sorted(sess.items(), key=lambda kv: kv[1][0]['_t']):
    evs.sort(key=lambda r: r['_t'])
    t0, t1 = evs[0]['_t'], evs[-1]['_t']
    dur=(t1-t0).total_seconds()
    gaps=[]
    for a,b in zip(evs, evs[1:]):
        g=(b['_t']-a['_t']).total_seconds()
        if g>4: gaps.append((round((a['_t']-t0).total_seconds(),1), round(g,1)))
    u=ua(evs[0])
    print(f"\n--- sessao {s} | {len(evs)} batidas")
    print(f"  UA: {u[:90]}")
    print(f"  ip: {evs[0].get('_ip')} | ref: {evs[0].get('_referer')}")
    print(f"  abre: {t0.isoformat()} | fecha: {t1.isoformat()} | dur: {dur:.1f}s")
    print(f"  buracos>4s: {gaps if gaps else 'nenhum'}")
    amb=(evs[0].get('ambiente') or {})
    print(f"  ambiente: tela={amb.get('tela')} plats={amb.get('plataforma')} dpr={amb.get('dpr')} toque={amb.get('toque')}")
    print(f"  tipos: {collections.Counter(r.get('tipo') for r in evs)}")

# dump detail per session to json for next step
with open('/tmp/sessoes_dono.json','w') as fh:
    json.dump({s:[{'t':r['_t'].isoformat(),'tipo':r.get('tipo'),'motivo':r.get('motivo'),'ms':r.get('ms_desde_abertura'),'linhas':r.get('linhas'),'ua':ua(r),'ip':r.get('_ip')} for r in evs] for s,evs in sess.items()}, fh)
print("\nsalvo /tmp/sessoes_dono.json")
