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
by=collections.OrderedDict()
for r in rows:
    by.setdefault(r.get('sessao'), []).append(r)

print("sessoes e UA:")
for s, rs in by.items():
    rs=[r for r in rs if ts(r)]; rs.sort(key=ts)
    if not rs: continue
    ua='MAC' if 'Macintosh' in (rs[0].get('_ua') or '') else ('IPHONE' if 'iPhone' in (rs[0].get('_ua') or '') else 'HEADLESS')
    print(f"  {s:16s} {ua:8s} {ts(rs[0]).strftime('%H:%M:%S')}-{ts(rs[-1]).strftime('%H:%M:%S')}Z dur={(ts(rs[-1])-ts(rs[0])).total_seconds():6.0f}s n={len(rs)}")

print("\n=== o que acontece DEPOIS de clicar 'VER EM 3D' em cada sessao ===")
for s, rs in by.items():
    rs=[r for r in rs if ts(r)]; rs.sort(key=ts)
    if not rs: continue
    ua='MAC' if 'Macintosh' in (rs[0].get('_ua') or '') else 'HEADLESS'
    evs=[]
    for r in rs:
        for l in (r.get('linhas') or []):
            evs.append((ts(r), l.strip()))
    # dedupe
    seen=set(); uniq=[]
    for t,l in evs:
        if l in seen: continue
        seen.add(l); uniq.append((t,l))
    idx=[i for i,(t,l) in enumerate(uniq) if 'VER EM 3D' in l and '[click]' in l]
    for i in idx:
        t,l=uniq[i]
        after=uniq[i+1:i+4]
        print(f"  {s} [{ua}] clique em {t.strftime('%H:%M:%S')} ({l.split('|')[0][:60]}) -> proximos: {[a[1][:90] for a in after]}  | fim da sessao {ts(rs[-1]).strftime('%H:%M:%S')}")
        break
