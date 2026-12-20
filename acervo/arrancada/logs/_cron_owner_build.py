import json, glob, datetime, collections, re

files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
rows = []
for f in files:
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln = ln.strip()
        if ln:
            try:
                rows.append(json.loads(ln))
            except Exception:
                pass

def ts(d):
    v = d.get('_servidor_quando') or d.get('ambiente', {}).get('quando')
    if not v:
        return None
    try:
        t = datetime.datetime.fromisoformat(v.replace('Z', '+00:00'))
    except Exception:
        return None
    if t.tzinfo is None:
        t = t.replace(tzinfo=datetime.timezone.utc)
    return t

def ua(d):
    return d.get('ambiente', {}).get('ua') or d.get('_ua') or ''

cur = json.load(open('/root/arrancada/versoes.json'))

sess = ['smwlcpjppalmsj', 'smwlcpo8dtq09y', 'smwldt0gvluc58', 'smwlf1nxmnjjrs', 'sem-id']
print("### ULTIMO REGISTRO DO DONO POR SESSAO ###")
for s in sess:
    lst = [d for d in rows if d.get('sessao') == s and ('Macintosh' in ua(d) or 'iPhone' in ua(d))]
    if not lst:
        continue
    lst.sort(key=lambda d: ts(d) or datetime.datetime.min.replace(tzinfo=datetime.timezone.utc))
    d = lst[-1]
    print(f"\n--- {s}: {len(lst)} registros, ultimo {ts(d).isoformat()} (servidor)")
    print("   tamanho do pacote de linhas:", len(d.get('linhas') or []))
    for L in (d.get('linhas') or []):
        if '[scripts]' in L or '[globais]' in L or '[build]' in L:
            print("   *", L)
    # build compare
    for L in (d.get('linhas') or []):
        if '[build]' in L and '{' in L:
            j = L[L.index('{'):]
            try:
                rep = json.loads(j)
            except Exception as e:
                print("   build parse erro:", e)
                continue
            print("\n   >>> BUILD REPORTADO pelo dono: gerado =", rep.get('gerado'))
            ra = rep.get('arquivos', {})
            ca = cur.get('arquivos', {})
            print("   >>> BUILD ATUAL (versoes.json): gerado =", cur.get('gerado'))
            difs = [(k, ra.get(k), ca.get(k)) for k in sorted(set(ra) | set(ca)) if ra.get(k) != ca.get(k)]
            print("   >>> DIVERGENCIAS:", len(difs))
            for k, a, b in difs:
                print(f"      {k}: reportado={a} atual={b}")
            print("   >>> arquivos no reportado:", len(ra), "| no atual:", len(ca))

print("\n### EVENTOS (todas as linhas, sessao do dono, ordem cronologica) ###")
for d in sorted([d for d in rows if d.get('sessao') in sess and ('Macintosh' in ua(d) or 'iPhone' in ua(d))],
                key=lambda d: ts(d) or datetime.datetime.min.replace(tzinfo=datetime.timezone.utc)):
    print(ts(d).isoformat(), d.get('sessao'), d.get('tipo'), '| ms=', d.get('ms_desde_abertura'), '| nlinhas=', len(d.get('linhas') or []))
