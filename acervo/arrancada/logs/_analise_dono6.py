import json, glob, datetime, collections
rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: rows.append(json.loads(ln))
        except Exception: pass
def ts(r):
    q=r.get('_servidor_quando')
    try: return datetime.datetime.fromisoformat(q.replace('Z','+00:00'))
    except Exception: return None
rows=[r for r in rows if ts(r)]
rows.sort(key=ts)
print("ultimos 6 registros do arquivo:")
for r in rows[-6:]:
    print("  ", r.get('_servidor_quando'), r.get('sessao'), r.get('tipo'), (r.get('_ua') or '')[:50], "| n_linhas", len(r.get('linhas') or []))
print("\nultimos registros por UA-tipo:")
for ua_key in ('HeadlessChrome','Macintosh'):
    sub=[r for r in rows if ua_key in (r.get('_ua') or '')]
    print(f"  {ua_key}: n={len(sub)} ultimo={ts(sub[-1]).isoformat()}")
print("\n=== registros 'sem-id' do dono (completos, sem linhas) ===")
for r in rows:
    if r.get('sessao')=='sem-id':
        print("  ", r.get('_servidor_quando'), "| tipo", r.get('tipo'), "| motivo", r.get('motivo'), "| ms", r.get('ms_desde_abertura'), "| enviados", r.get('enviados'), "| ambiente", json.dumps(r.get('ambiente'))[:200], "| n_linhas", len(r.get('linhas') or []))
