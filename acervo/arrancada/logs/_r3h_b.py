import json, datetime, collections, re

P = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
NOW = datetime.datetime(2026, 11, 17, 16, 33, 0, tzinfo=datetime.timezone.utc)
CUT = NOW - datetime.timedelta(hours=3)

rows = []
with open(P, 'r', errors='replace') as f:
    for i, line in enumerate(f, 1):
        line = line.strip()
        if not line:
            continue
        try:
            d = json.loads(line)
        except Exception:
            continue
        sq = d.get('_servidor_quando')
        if not sq:
            continue
        try:
            d['_t'] = datetime.datetime.fromisoformat(sq.replace('Z', '+00:00'))
        except Exception:
            continue
        d['_ln'] = i
        rows.append(d)

def ua_of(d):
    return (d.get('_ua') or '') or ((d.get('ambiente') or {}).get('ua') or '')

def is_owner(d):
    u = ua_of(d)
    return ('Macintosh' in u) or ('iPhone' in u)

owner = [d for d in rows if is_owner(d)]
by = collections.defaultdict(list)
for d in owner:
    by[d.get('sessao', '?')].append(d)

def br(ts):
    return (ts - datetime.timedelta(hours=3)).strftime('%H:%M:%S')

for s, v in sorted(by.items(), key=lambda kv: kv[1][0]['_t']):
    v.sort(key=lambda x: (x['_t'], x['_ln']))
    last = v[-1]['_t']
    if last < CUT:
        continue
    ua = ua_of(v[0])
    amb = v[0].get('ambiente') or {}
    print('=' * 100)
    print(f'SESSAO {s}  ua={ua[-40:]}  tela={amb.get("tela")}  idioma={amb.get("idioma")}  linhas={len(v)}')
    print(f'  primeira recebida {v[0]["_t"].isoformat()} (BR {br(v[0]["_t"])})  ms_desde_abertura={v[0].get("ms_desde_abertura")}')
    print(f'  ultima   recebida {last.isoformat()} (BR {br(last)})  ms_desde_abertura={v[-1].get("ms_desde_abertura")} enviados={v[-1].get("enviados")}')
    print(f'  duracao servidor={(last - v[0]["_t"]).total_seconds():.1f}s  duracao cliente={((v[-1].get("ms_desde_abertura") or 0) - (v[0].get("ms_desde_abertura") or 0))/1000:.1f}s')
    # gaps
    gaps = []
    for a, b in zip(v, v[1:]):
        g = (b['_t'] - a['_t']).total_seconds()
        mg = ((b.get('ms_desde_abertura') or 0) - (a.get('ms_desde_abertura') or 0)) / 1000.0
        if g > 4 or mg > 4:
            gaps.append((a, b, g, mg))
    if not gaps:
        print('  gaps>4s: nenhum')
    for a, b, g, mg in gaps:
        print(f'  GAP servidor={g:.1f}s cliente={mg:.1f}s  entre ms={a.get("ms_desde_abertura")} e {b.get("ms_desde_abertura")}  (BR {br(a["_t"])}->{br(b["_t"])})')
    # lines of last beat (cumulative)
    L = v[-1].get('linhas') or []
    sc = [x for x in L if '[scripts]' in x]
    gl = [x for x in L if '[globais]' in x]
    bd = [x for x in L if '[build]' in x]
    print(f'  [build] {bd[-1][:300] if bd else "AUSENTE"}')
    print(f'  [scripts] {sc[-1][:400] if sc else "AUSENTE"}')
    print(f'  [globais] {gl[-1][:300] if gl else "AUSENTE"}')
    print(f'  total linhas buffer={len(L)}')
    print('  ULTIMAS 12 linhas do buffer:')
    for x in L[-12:]:
        print('    ', x[:220])
