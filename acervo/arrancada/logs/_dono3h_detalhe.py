import json, glob, os, re
from datetime import datetime, timezone, timedelta

CET = timezone(timedelta(hours=1))
agora = datetime.now(timezone.utc)
corte = agora - timedelta(hours=3)

def parse_ts(t):
    if not t: return None
    return datetime.fromisoformat(t.replace('Z', '+00:00'))

rows = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, encoding='utf-8', errors='replace') as fh:
        for n, line in enumerate(fh, 1):
            line = line.strip()
            if not line: continue
            try: j = json.loads(line)
            except Exception: continue
            ts = parse_ts(j.get('_servidor_quando'))
            if ts is None: continue
            j['_ts'] = ts; j['_file'] = os.path.basename(f); j['_line'] = n
            rows.append(j)

print('=== HISTOGRAMA POR HORA (CET) ===')
from collections import Counter
c = Counter(r['_ts'].astimezone(CET).strftime('%H') for r in rows)
for h in sorted(c): print(' ', h+'h', c[h])

def eh_dono(ua):
    u = (ua or '').lower()
    return 'macintosh' in u or 'iphone' in u

sessoes = {}
for r in rows:
    sessoes.setdefault(r.get('sessao') or 'sem-id', []).append(r)

alvo = []
for s, evs in sessoes.items():
    evs.sort(key=lambda x: x['_ts'])
    ua = evs[0].get('_ua') or ''
    if eh_dono(ua) and evs[-1]['_ts'] >= corte:
        alvo.append((s, evs))
alvo.sort(key=lambda kv: kv[1][0]['_ts'])

for s, evs in alvo:
    print('\n' + '='*80)
    print('SESSAO', s)
    print('UA:', evs[0].get('_ua'))
    print('IP:', evs[0].get('_ip'))
    amb0 = evs[0].get('ambiente') or {}
    print('AMBIENTE abertura:', json.dumps(amb0, ensure_ascii=False)[:600])
    t0, t1 = evs[0]['_ts'], evs[-1]['_ts']
    print('ABERTURA CET:', t0.astimezone(CET).strftime('%Y-%m-%d %H:%M:%S'), '| ULTIMA CET:', t1.astimezone(CET).strftime('%H:%M:%S'))
    print('DURACAO s:', round((t1-t0).total_seconds(), 1))
    print('N eventos:', len(evs))
    print('--- TIMELINE (t rel em s | dt de batida | tipo/motivo) ---')
    prev = t0
    for i, e in enumerate(evs):
        rel = (e['_ts'] - t0).total_seconds()
        dt = (e['_ts'] - prev).total_seconds() if i else 0.0
        amb = e.get('ambiente') or {}
        print(f'{i:3d} t={rel:7.1f}s dt={dt:6.1f}s tipo={e.get("tipo")} motivo={e.get("motivo")} ms_desde_abertura={e.get("ms_desde_abertura")} url={amb.get("url")} enviados={e.get("enviados")} nlinhas={len(e.get("linhas") or [])}')
        prev = e['_ts']
    print('--- GAPS > 4s entre batidas ---')
    any_gap = False
    prev = None
    for i, e in enumerate(evs):
        if e.get('tipo') == 'batida' or 'batida' in str(e.get('motivo','')):
            if prev is not None:
                g = (e['_ts'] - prev).total_seconds()
                if g > 4:
                    any_gap = True
                    print(f'  BURACO {g:.1f}s terminando em t={(e["_ts"]-t0).total_seconds():.1f}s (batida anterior t={(prev-t0).total_seconds():.1f}s)')
            prev = e['_ts']
    if not any_gap: print('  nenhum > 4s')
    print('--- LINHAS [scripts] / [globais] / [build] ---')
    vistos = set()
    for e in evs:
        for l in (e.get('linhas') or []):
            if '[scripts]' in l or '[globais]' in l or '[build]' in l or 'THREE' in l:
                if l not in vistos:
                    vistos.add(l); print('  ', l[:700])
    print('--- ULTIMOS 5 EVENTOS DE INTERACAO (clique/toque/tela/pointer) ---')
    inter = [l for e in evs for l in (e.get('linhas') or []) if re.search(r'\[(click|pointerdown|pointerup|touchend|touchstart|tela|keydown)\]', l)]
    for l in inter[-5:]: print('  ', l[:400])
    print('--- ULTIMAS 25 LINHAS CRUAS DO ULTIMO EVENTO ---')
    ult = evs[-1].get('linhas') or []
    for l in ult[-25:]: print('  ', l[:400])
