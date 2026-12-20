import json
d=json.load(open('/tmp/sessoes_dono.json'))
for s, evs in d.items():
    print("="*70)
    print("SESSAO", s, "| batidas:", len(evs))
    for e in evs:
        linhas = e.get('linhas') or []
        print(f"\n  [{e['t']}] tipo={e['tipo']} motivo={e.get('motivo')} ms={e.get('ms')} linhas={len(linhas)}")
        for L in linhas:
            print("     |", str(L)[:400])
