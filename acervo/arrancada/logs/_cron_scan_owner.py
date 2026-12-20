import json, glob, os
from datetime import datetime, timezone, timedelta

FILES = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
AGORA = datetime.now(timezone.utc)
CORTE = AGORA - timedelta(hours=3)
print("AGORA UTC:", AGORA.isoformat(), "| CORTE:", CORTE.isoformat())

def ts(d):
    q = d.get('_servidor_quando')
    if q:
        try:
            t = datetime.fromisoformat(q.replace('Z', '+00:00'))
            return t.astimezone(timezone.utc)
        except Exception:
            pass
    amb = d.get('ambiente') or {}
    q = amb.get('quando')
    if q:
        try:
            t = datetime.fromisoformat(q.replace('Z', '+00:00'))
            return t.astimezone(timezone.utc)
        except Exception:
            pass
    return None

def ua_of(d):
    return (d.get('_ua') or '') + ' | ' + ((d.get('ambiente') or {}).get('ua') or '')

def is_owner(d):
    u = ua_of(d)
    return ('Macintosh' in u) or ('iPhone' in u)

sessoes = {}
tipos = {}
total = 0
for fp in FILES:
    with open(fp, errors='replace') as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                d = json.loads(line)
            except Exception:
                continue
            t = ts(d)
            if t is None or t < CORTE:
                continue
            total += 1
            tipos[d.get('tipo')] = tipos.get(d.get('tipo'), 0) + 1
            if not is_owner(d):
                continue
            s = d.get('sessao') or 'SEM-SESSAO'
            sessoes.setdefault(s, []).append((t, d))

print(f"linhas na janela: {total}")
print("tipos:", json.dumps(tipos, ensure_ascii=False))
print(f"SESSOES DO DONO: {len(sessoes)}")
for s, evs in sorted(sessoes.items(), key=lambda kv: kv[1][0][0]):
    evs.sort(key=lambda x: x[0])
    print(f"  {s}: {len(evs)} batidas | {evs[0][0].isoformat()} -> {evs[-1][0].isoformat()} | ua={evs[0][1].get('_ua','')[:60]}")
