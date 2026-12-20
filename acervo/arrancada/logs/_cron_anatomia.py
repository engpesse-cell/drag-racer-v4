import json, glob, datetime, collections

recs = []
for f in glob.glob('/root/arrancada/logs/acessos-*.jsonl'):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln = ln.strip()
        if not ln: continue
        try: recs.append(json.loads(ln))
        except Exception: pass

def amb(r): return r.get('ambiente') or {}
def ts(r):
    s = r.get('_servidor_quando') or ''
    try: return datetime.datetime.fromisoformat(s.replace('Z','+00:00'))
    except Exception: return None

# 1) anatomia de uma sessao com gaps de 12s
alvo = 'smwl02oeehiafe'
rs = sorted([r for r in recs if r.get('sessao') == alvo], key=ts)
print("### anatomia", alvo)
prev = None
for r in rs:
    t = ts(r)
    d = (t-prev).total_seconds() if prev else 0
    print(f"  srv={t.strftime('%H:%M:%S')} d={d:5.1f}s ms_abert={r.get('ms_desde_abertura')} enviados={r.get('enviados')} quando={amb(r).get('quando')} nlin={len(r.get('linhas') or [])}")
    prev = t

# 2) ultimas batidas do log, qualquer UA
print("\n### ultimas 12 batidas do arquivo")
allr = sorted([r for r in recs if ts(r)], key=ts)[-12:]
for r in allr:
    a = amb(r)
    print(f"  {ts(r).strftime('%H:%M:%S')} sess={r.get('sessao')} tipo={r.get('tipo')} ua={((r.get('_ua') or '')[:60])} plat={a.get('plataforma')} idioma={a.get('idioma')} url={a.get('url')}")

# 3) sem-id: distribuicao por hora
print("\n### sem-id batidas por hora (UTC)")
c = collections.Counter()
for r in recs:
    if (r.get('sessao') or '') == 'sem-id' and ts(r):
        c[ts(r).strftime('%H')] += 1
print(dict(sorted(c.items())))

# 4) ultima atividade real do dono (pt-BR + MacIntel)
print("\n### ultimas 6 batidas DONO REAL (pt-BR/MacIntel)")
ro = [r for r in recs if amb(r).get('idioma')=='pt-BR' and amb(r).get('plataforma')=='MacIntel' and ts(r)]
for r in sorted(ro, key=ts)[-6:]:
    print(f"  {ts(r).strftime('%H:%M:%S')} sess={r.get('sessao')} tela={amb(r).get('tela')} nlin={len(r.get('linhas') or [])}")
