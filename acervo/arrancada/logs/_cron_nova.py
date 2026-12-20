import json

ls = []
for l in open('/root/arrancada/logs/acessos-2026-11-18.jsonl', errors='replace'):
    l = l.strip()
    if l:
        try:
            ls.append(json.loads(l))
        except Exception:
            pass

print("ultimos 8 registros do arquivo de hoje:")
for d in ls[-8:]:
    ua = (d.get('ambiente') or {}).get('ua') or d.get('_ua', '')
    k = 'Mac' if 'Macintosh' in ua else ('iOS' if 'iPhone' in ua or 'iPad' in ua else 'outro')
    print(" ", d.get('_servidor_quando'), d.get('sessao'), d.get('tipo'), d.get('motivo'),
          'ms=', d.get('ms_desde_abertura'), k, 'nlinhas=', len(d.get('linhas') or []))

alvo = 'smwlhn5cdeomyv'
print("\n=== detalhe da sessao nova ===")
for d in ls:
    if d.get('sessao') != alvo:
        continue
    amb = d.get('ambiente') or {}
    print("--", d.get('_servidor_quando'), d.get('tipo'), 'ms=', d.get('ms_desde_abertura'), 'enviados=', d.get('enviados'))
    if amb:
        print("   url:", amb.get('url'), "| tela:", amb.get('tela'), "| dpr:", amb.get('dpr'), "| ua:", (amb.get('ua') or '')[:45])
    for L in d.get('linhas') or []:
        print("   |", L[:300])
