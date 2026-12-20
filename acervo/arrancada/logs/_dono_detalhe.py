#!/usr/bin/env python3
# -*- coding: utf-8 -*-
import json, glob, re
from datetime import datetime, timedelta, timezone

JANELA_H = 3
agora = datetime.now(timezone.utc)
corte = agora - timedelta(hours=JANELA_H)

regs = []
for a in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(a, encoding='utf-8', errors='replace'):
        ln = ln.strip()
        if not ln:
            continue
        try:
            r = json.loads(ln)
        except Exception:
            continue
        s = r.get('_servidor_quando') or ''
        try:
            r['_t'] = datetime.fromisoformat(s.replace('Z', '+00:00'))
        except Exception:
            r['_t'] = None
        regs.append(r)

def ua_of(r):
    return (r.get('_ua') or '') + ' ' + ((r.get('ambiente') or {}).get('ua') or '')
def is_dono(r):
    u = ua_of(r)
    return ('Macintosh' in u) or ('iPhone' in u)

donos = [r for r in regs if is_dono(r) and r['_t'] and r['_t'] >= corte]

def brl(t):
    if t is None:
        return '?'
    b = t - timedelta(hours=4)
    return b.strftime('%H:%M:%S')

def secs(r):
    try:
        return int(r.get('ms_desde_abertura') or 0) / 1000.0
    except Exception:
        return None

ordem = {}
for r in donos:
    ordem.setdefault(r.get('sessao'), []).append(r)

for sid, rs in ordem.items():
    rs.sort(key=lambda r: (r['_t'], r.get('ms_desde_abertura') or 0))
    print('\n' + '=' * 78)
    print(f'SESSAO {sid}  | {len(rs)} batidas')
    t0, t1 = rs[0]['_t'], rs[-1]['_t']
    print(f"  primeira: {t0.isoformat(timespec='seconds')} (Brasília {brl(t0)})  ultima: {t1.isoformat(timespec='seconds')} (Brasília {brl(t1)})")
    print(f"  duracao parede: {(t1-t0).total_seconds():.1f}s | ms_desde_abertura: {secs(rs[0])} -> {secs(rs[-1])}")
    ipse = {}
    referers = {}
    for r in rs:
        ipse[r.get('_ip')] = ipse.get(r.get('_ip'), 0) + 1
        referers[r.get('_referer')] = referers.get(r.get('_referer'), 0) + 1
    print(f"  ip: {ipse}")
    print(f"  ua: {ua_of(rs[0])[:150]}")
    amb = (rs[0].get('ambiente') or {})
    print(f"  ambiente: tela={amb.get('tela')} janela={amb.get('janela')} dpr={amb.get('dpr')} toque={amb.get('toque')} plataforma={amb.get('plataforma')} memoria={amb.get('memoria')} mem={amb.get('marca_memoria')}")
    # tipos
    tipos = {}
    for r in rs:
        tipos[r.get('tipo')] = tipos.get(r.get('tipo'), 0) + 1
    print(f"  tipos: {tipos}")
    # gaps
    print('  --- GAPS > 4s ---')
    achou = False
    for i in range(1, len(rs)):
        d = (rs[i]['_t'] - rs[i-1]['_t']).total_seconds()
        a, b = secs(rs[i-1]), secs(rs[i])
        if d > 4:
            achou = True
            print(f"    buraco {d:.1f}s entre +{a} e +{b} (Brasília {brl(rs[i-1]['_t'])} -> {brl(rs[i]['_t'])}) motivo_nova={rs[i].get('motivo')}")
    if not achou:
        print('    nenhum')
    # scripts / globais
    for r in rs:
        for l in (r.get('linhas') or []):
            if '[scripts]' in l or '[globais]' in l:
                print(f"    [{brl(r['_t'])} +{secs(r)}] {l[:400]}")
    # ultimos 5 eventos (linhas)
    print('  --- ULTIMOS EVENTOS ---')
    evs = []
    for r in rs:
        for l in (r.get('linhas') or []):
            if any(k in l for k in ('[click]', '[pointerdown]', '[tela]', '[erro]', '[TRAVA]', '[scripts]', '[globais]', '[toque]', '[morte]', '[fim]')):
                evs.append((r['_t'], secs(r), l))
    for t, s, l in evs[-8:]:
        print(f"    {brl(t)} +{s} {l[:230]}")
    if not evs:
        print('    (sem linhas de evento)')
