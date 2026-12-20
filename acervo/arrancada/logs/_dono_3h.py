#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Resumo das sessoes do DONO (UA Macintosh/iPhone) nas ultimas 3h."""
import json, glob, sys
from datetime import datetime, timedelta, timezone

JANELA_H = 3
agora = datetime.now(timezone.utc)
corte = agora - timedelta(hours=JANELA_H)

arqs = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
regs = []
for a in arqs:
    with open(a, encoding='utf-8', errors='replace') as f:
        for i, ln in enumerate(f, 1):
            ln = ln.strip()
            if not ln:
                continue
            try:
                r = json.loads(ln)
            except Exception:
                continue
            r['_arq'] = a
            regs.append(r)

def ts(r):
    s = r.get('_servidor_quando') or ''
    try:
        return datetime.fromisoformat(s.replace('Z', '+00:00'))
    except Exception:
        return None

for r in regs:
    r['_t'] = ts(r)

print("total linhas:", len(regs))
print("agora UTC:", agora.isoformat(timespec='seconds'), "| corte:", corte.isoformat(timespec='seconds'))
print("arquivos:", arqs)

uas = {}
for r in regs:
    ua = r.get('_ua') or (r.get('ambiente') or {}).get('ua') or ''
    key = ua[:110]
    uas[key] = uas.get(key, 0) + 1
print("\n=== UA distintos ===")
for k, v in sorted(uas.items(), key=lambda x: -x[1]):
    print(f"{v:6d}  {k}")

def is_dono(r):
    ua = (r.get('_ua') or '') + ' ' + ((r.get('ambiente') or {}).get('ua') or '')
    return ('Macintosh' in ua) or ('iPhone' in ua)

donos = [r for r in regs if is_dono(r)]
print("\nsessoes dono (todas):", len(donos), "| sessoes distintas:", len({r.get('sessao') for r in donos}))
donos_w = [r for r in donos if r['_t'] and r['_t'] >= corte]
print("sessoes dono (ultimas 3h):", len(donos_w), "| sessões:", sorted({r.get('sessao') for r in donos_w}))
