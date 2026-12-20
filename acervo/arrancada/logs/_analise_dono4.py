import json, glob, datetime, collections

rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: rows.append(json.loads(ln))
        except Exception: pass

def ts(r):
    q=r.get('_servidor_quando') or (r.get('ambiente') or {}).get('quando')
    try: return datetime.datetime.fromisoformat(q.replace('Z','+00:00'))
    except Exception: return None

owner=[r for r in rows if ('Macintosh' in (r.get('_ua') or '') or 'iPhone' in (r.get('_ua') or ''))]
by=collections.OrderedDict()
for r in owner: by.setdefault(r.get('sessao'), []).append(r)

for s, rs in by.items():
    rs=[r for r in rs if ts(r)]; rs.sort(key=ts)
    t0,t1=ts(rs[0]),ts(rs[-1])
    scripts=[l for r in rs for l in (r.get('linhas') or []) if '[scripts]' in l]
    globs=[l for r in rs for l in (r.get('linhas') or []) if '[globais]' in l]
    print(f"{s} | {t0.strftime('%H:%M:%S')}-{t1.strftime('%H:%M:%S')}Z | dur={(t1-t0).total_seconds():.0f}s | linhas={len(rs)}")
    print("   scripts:", set(scripts) or "AUSENTE")
    print("   globais:", set(globs) or "AUSENTE")
    print("   enviados max:", max(r.get('enviados') or 0 for r in rs), "| ambiente tela:", (rs[0].get('ambiente') or {}).get('tela'), "| ua:", (rs[0].get('_ua') or '')[:95])

print("\n=== DETALHE smwk1ho0afrzlx: timeline completa (seg, tipo, motivo, n_linhas) ===")
rs=[r for r in by['smwk1ho0afrzlx'] if ts(r)]; rs.sort(key=ts)
t0=ts(rs[0])
for r in rs:
    sec=(ts(r)-t0).total_seconds()
    print(f"  {sec:7.1f}s ms={r.get('ms_desde_abertura')} tipo={r.get('tipo')} motivo={r.get('motivo')} linhas={len(r.get('linhas') or [])}")
