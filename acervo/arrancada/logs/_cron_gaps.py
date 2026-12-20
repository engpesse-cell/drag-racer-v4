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

alvos = ['smwkzrxp18pwr6','smwkzt5iv61zy1','smwkzvbfccnl26','smwkzzrysywaaz','smwl01yusaj03o',
         'smwl02oeehiafe','smwl05sac1ht0z','smwl0bkk9hh8sv','smwl0dq8j9m6vo','smwl331qkpxtm0','smwl3aden1c3ik']
for sid in alvos:
    rs = sorted([r for r in recs if r.get('sessao')==sid], key=ts)
    a = ts(rs[0])
    g=[]; prev=None
    for r in rs:
        t=ts(r)
        if prev and (t-prev).total_seconds()>4:
            g.append(f"{int((prev-a).total_seconds())}s+{int((t-prev).total_seconds())}s")
        prev=t
    tot = sum(int(x.split('+')[1][:-1]) for x in g)
    print(f"{sid} n={len(rs)} dur={(ts(rs[-1])-a).total_seconds():.0f}s gaps={len(g)} tempo_travado={tot}s")
    print("   ", ", ".join(g) if g else "nenhum")

# eventos detalhados do ultimo trecho da sessao grande 19:26
print("\n### 19:26:55 (smwl331qkpxtm0) eventos a partir de +180s")
rs = sorted([r for r in recs if r.get('sessao')=='smwl331qkpxtm0'], key=ts)
a=ts(rs[0])
for r in rs:
    off=int((ts(r)-a).total_seconds())
    if off < 180: continue
    for L in (r.get('linhas') or []):
        print(f"  +{off}s {L.strip()[:150]}")
