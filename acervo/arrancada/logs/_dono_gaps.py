import json, glob, datetime, collections

rows = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln = ln.strip()
        if not ln:
            continue
        try:
            d = json.loads(ln)
        except Exception:
            continue
        if d.get('_servidor_quando'):
            d['_t'] = datetime.datetime.fromisoformat(d['_servidor_quando'])
            rows.append(d)

own = [r for r in rows if 'Macintosh' in (r.get('_ua') or '')]

def evs(s):
    out = []
    for r in own:
        if r.get('sessao') != s:
            continue
        seen = set()
        for it in (r.get('linhas') or []):
            if isinstance(it, str) and it.startswith('+') and it not in seen:
                seen.add(it)
                out.append((r.get('ms_desde_abertura'), it))
    return out

for s in ['smwk1ho0afrzlx', 'smwk20ls0fih51', 'smwk1xyuyscnzj']:
    e = evs(s)
    print("#" * 70)
    print("SESSAO", s, "eventos:", len(e))
    # event type histogram by tag
    tags = collections.Counter()
    for _, it in e:
        t = it.split(']')[0].split('[')[-1]
        tags[t] += 1
    print("tipos:", dict(tags))
    # events in the 600-800s region
    print("--- eventos entre 600s e 780s (regiao dos buracos) ---")
    for m, it in e:
        if m and 595000 <= m <= 780000:
            print(f"  {m/1000:.1f}s {it[:150]}")
    print("--- ULTIMOS 15 eventos com ms ---")
    for m, it in e[-15:]:
        print(f"  {m} {it[:200]}")
