import json, glob, re, datetime, os

AGORA = datetime.datetime(2026, 11, 18, 5, 39, 17, tzinfo=datetime.timezone.utc)
CORTE = AGORA - datetime.timedelta(hours=3)

def ts(s):
    try:
        return datetime.datetime.fromisoformat(s.replace('Z', '+00:00'))
    except Exception:
        return None

batidas = []
for fn in ['/root/arrancada/logs/acessos-2026-11-18.jsonl', '/root/arrancada/logs/acessos-2026-11-17.jsonl']:
    if not os.path.exists(fn):
        continue
    with open(fn, errors='replace') as f:
        for ln, line in enumerate(f, 1):
            line = line.strip()
            if not line:
                continue
            try:
                d = json.loads(line)
            except Exception:
                continue
            sv = d.get('_servidor_quando')
            t = ts(sv) if sv else None
            if t is None:
                amb = d.get('ambiente') or {}
                t = ts(amb.get('quando', ''))
            if t is None or t < CORTE - datetime.timedelta(minutes=30):
                continue
            amb = d.get('ambiente') or {}
            ua = amb.get('ua') or d.get('_ua') or ''
            batidas.append({
                'arq': os.path.basename(fn), 'linha': ln, 'sessao': d.get('sessao'),
                'tipo': d.get('tipo'), 't': t, 'ua': ua, 'amb': amb,
                'linhas': d.get('linhas') or [], 'eventos': d.get('eventos') or d.get('evento') or [],
                'd': d,
            })

print('total batidas janela+30m:', len(batidas))
from collections import Counter
print('tipos:', Counter(b['tipo'] for b in batidas).most_common(12))
uas = Counter(b['ua'] for b in batidas)
print('\n--- UAs distintas:', len(uas))
for ua, c in uas.most_common(20):
    print(c, '|', ua[:150])
