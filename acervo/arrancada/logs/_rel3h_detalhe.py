#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Detalhe por sessao do DONO (UA Macintosh/iPhone) nas ultimas 3h."""
import json, glob
from datetime import datetime, timedelta, timezone

JANELA_H = 3
agora = datetime.now(timezone.utc)
corte = agora - timedelta(hours=JANELA_H)

regs = []
for a in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(a, encoding='utf-8', errors='replace') as f:
        for ln in f:
            ln = ln.strip()
            if not ln:
                continue
            try:
                r = json.loads(ln)
            except Exception:
                continue
            regs.append(r)

def ts(r):
    s = r.get('_servidor_quando') or ''
    try:
        return datetime.fromisoformat(s.replace('Z', '+00:00'))
    except Exception:
        return None

def is_dono(r):
    ua = (r.get('_ua') or '') + ' ' + ((r.get('ambiente') or {}).get('ua') or '')
    return ('Macintosh' in ua) or ('iPhone' in ua)

for r in regs:
    r['_t'] = ts(r)

donos = [r for r in regs if is_dono(r) and r['_t'] and r['_t'] >= corte]
# agrupa por sessao
sessoes = {}
for r in donos:
    sessoes.setdefault(r.get('sessao') or 'sem-id', []).append(r)

print(f"AGORA UTC = {agora.isoformat(timespec='seconds')} | corte = {corte.isoformat(timespec='seconds')}")
print(f"(Brasilia = UTC-3 -> agora {agora - timedelta(hours=3):%H:%M})")
print(f"batidas do dono na janela: {len(donos)} em {len(sessoes)} sessoes\n")

ordem = sorted(sessoes.items(), key=lambda kv: kv[1][0]['_t'])
for sid, rs in ordem:
    rs.sort(key=lambda r: r['_t'])
    t0, t1 = rs[0]['_t'], rs[-1]['_t']
    dur = (t1 - t0).total_seconds()
    ua = rs[0].get('_ua') or ''
    amb = rs[0].get('ambiente') or {}
    tela = amb.get('tela')
    print("=" * 78)
    print(f"SESSAO {sid}  | {len(rs)} batidas")
    print(f"  UA: {ua[:95]}")
    print(f"  tela: {tela} | plataforma: {amb.get('plataforma')} | idioma: {amb.get('idioma')}")
    print(f"  primeira batida: {t0.astimezone().isoformat(timespec='seconds')} (UTC {t0:%H:%M:%S})")
    print(f"  ultima  batida: {t1.astimezone().isoformat(timespec='seconds')} (UTC {t1:%H:%M:%S})")
    print(f"  duracao: {dur:.0f}s  ({dur/60:.1f} min)")
    tipos = {}
    for r in rs:
        tipos[r.get('tipo')] = tipos.get(r.get('tipo'), 0) + 1
    print(f"  tipos: {tipos}")
    # buracos
    gaps = []
    for a, b in zip(rs, rs[1:]):
        d = (b['_t'] - a['_t']).total_seconds()
        if d > 4:
            gaps.append((a, b, d))
    if gaps:
        print(f"  BURACOS >4s: {len(gaps)}")
        for a, b, d in gaps:
            rel = (a['_t'] - t0).total_seconds()
            print(f"    +{rel:7.0f}s -> buraco {d:7.0f}s | antes:{a.get('tipo')} depois:{b.get('tipo')} | url depois: {((b.get('ambiente') or {}).get('url') or '')[:70]}")
    else:
        print("  BURACOS >4s: nenhum")
    # scripts / globais
    scripts, globais = [], []
    for r in rs:
        for ln in (r.get('linhas') or []):
            if '[scripts]' in ln:
                scripts.append(ln)
            if '[globais]' in ln:
                globais.append(ln)
    print(f"  --- [scripts] ({len(scripts)} ocorrencias)")
    for s in scripts[:3]:
        print(f"      {s[:600]}")
    print(f"  --- [globais] ({len(globais)} ocorrencias)")
    for g in globais[:3]:
        print(f"      {g[:600]}")
    # build
    builds = []
    for r in rs:
        for ln in (r.get('linhas') or []):
            if '[build]' in ln:
                builds.append(ln)
    print(f"  --- [build] ({len(builds)})")
    for b in builds[:2]:
        print(f"      {b[:700]}")
    # ultimos 5 eventos
    evs = []
    for r in rs:
        for ln in (r.get('linhas') or []):
            if ln.startswith('+') and any(k in ln for k in ('[toque', '[clique', '[tela', '[erro', '[som', '[rede', '[hub', '[jogo', '[script', '[globais', '[visib', '[foco', '[perda', '[loop', '[quadro')):
                evs.append((r['_t'], r.get('tipo'), ln))
    print(f"  --- ultimos 5 eventos (de {len(evs)} relevantes)")
    for t, tipo, ln in evs[-5:]:
        rel = (t - t0).total_seconds()
        print(f"      +{rel:7.0f}s [{tipo}] {ln[:260]}")
    # ultima linha completa de cada tipo
    print(f"  --- ultimo registro da sessao (tipo={rs[-1].get('tipo')}, motivo={rs[-1].get('motivo')}, ms={rs[-1].get('ms_desde_abertura')})")
