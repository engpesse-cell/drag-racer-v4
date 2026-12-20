import json, glob, datetime, re

# 1) pega a ultima linha [build] do dono
builds = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        if 'Macintosh' not in ln and 'iPhone' not in ln:
            continue
        try:
            d = json.loads(ln)
        except Exception:
            continue
        for L in (d.get('linhas') or []):
            if '[build]' in L:
                j = L.split('[build]', 1)[1].strip()
                try:
                    builds.append((d.get('_servidor_quando'), d.get('sessao'), json.loads(j)))
                except Exception as e:
                    pass

cur = json.load(open('/root/arrancada/versoes.json'))
print("VERSAO ATUAL (versoes.json): gerado", cur['gerado'])
seen = {}
for ts, s, b in builds:
    seen.setdefault(json.dumps(b, sort_keys=True), (ts, s, b))
print("\nbuilds distintos vistos no navegador do dono:", len(seen))
for k, (ts, s, b) in seen.items():
    print(f"\n-- visto em {ts} sessao={s}  gerado={b.get('gerado')}")
    dif = {f: (b['arquivos'].get(f), cur['arquivos'].get(f))
           for f in set(list(b['arquivos'])+list(cur['arquivos']))
           if b['arquivos'].get(f) != cur['arquivos'].get(f)}
    if dif:
        print("   DIFERENCA vs atual:")
        for f, (a, c) in sorted(dif.items()):
            print(f"     {f}: navegador={a}  disco={c}")
    else:
        print("   IDENTICO ao versoes.json atual (todos os 19 hashes)")

print("\nversoes.json completo:")
print(json.dumps(cur, indent=1, ensure_ascii=False))
