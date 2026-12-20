import json
n = 0
with open('/root/arrancada/logs/acessos-2026-11-17.jsonl') as f:
    for l in f:
        if '"Macintosh"' not in l and '"iPhone"' not in l:
            continue
        try:
            d = json.loads(l)
        except Exception:
            continue
        for ln in (d.get('linhas') or []):
            if '[build]' in ln:
                n += 1
                if n <= 3:
                    print('SESSAO', d.get('sessao'))
                    print('RAW len', len(ln))
                    print(repr(ln[:80]))
                    print(repr(ln[-80:]))
                    i = ln.find('[build]') + 7
                    try:
                        b = json.loads(ln[i:].strip())
                        print('OK parse, gerado =', b.get('gerado'))
                    except Exception as e:
                        print('ERRO parse:', e)
                    print('-' * 60)
print('total linhas com [build]:', n)
