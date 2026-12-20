import json, re
rel = re.compile(r"\+(\d+)ms")
rows = [json.loads(l) for l in open("/root/arrancada/logs/acessos-2026-11-17.jsonl") if l.strip()]
g = [r for r in rows if r.get("sessao") == "smwkh4hwv9n8pe" and r.get("ms_desde_abertura") is not None]
g.sort(key=lambda r: r["ms_desde_abertura"])
prev = None
for r in g:
    m = r["ms_desde_abertura"]
    novos = []
    if prev is not None:
        antigos = set(prev.get("linhas", []))
        novos = [l for l in r.get("linhas", []) if l not in antigos]
    if prev is None or (m - prev["ms_desde_abertura"]) > 4000:
        d = (m - prev["ms_desde_abertura"]) if prev else None
        print(f"--- BATIDA ms={m} (delta={'%d' % d if d else '-'}) enviados={r.get('enviados')}")
        for l in novos[:12]:
            print("     ", l[:130])
        print("      ... novos nessa batida:", len(novos))
    prev = r

print("\n=== eventos com timestamp DENTRO dos buracos ===")
todos = set()
for r in g:
    for l in r.get("linhas", []):
        todos.add(l)
mm = []
for l in todos:
    x = rel.search(l)
    if x:
        mm.append((int(x.group(1)), l))
mm.sort()
faixas = [(98000, 180000), (222000, 308000), (320000, 452000), (476000, 583000)]
for ms, l in mm:
    if any(a < ms < b for a, b in faixas):
        print("  ", l[:140])
