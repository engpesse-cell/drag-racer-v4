import json, glob, datetime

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
rs=[r for r in rows if r.get('sessao')=='smwk1ho0afrzlx' and ts(r)]
rs.sort(key=ts); t0=ts(rs[0])
print("=== janela 560s-770s batidas ===")
for r in rs:
    sec=(ts(r)-t0).total_seconds()
    if sec>555:
        print(f"  {sec:7.1f}s ms_cliente={r.get('ms_desde_abertura')} n_linhas={len(r.get('linhas') or [])} ultima={(r.get('linhas') or ['-'])[-1][:120]}")
print("\n=== eventos (campo linhas) dos 3 ultimos registros, completos ===")
for r in rs[-3:]:
    print("--- registro", r.get('_servidor_quando'), "n=",len(r.get('linhas') or []))
    for l in (r.get('linhas') or []): print("    ", l[:230])
