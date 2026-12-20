#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Relatorio final: sessoes do DONO (Mac/iPhone) nas ultimas 3h."""
import json, glob, re
from datetime import datetime, timedelta, timezone

BR = timezone(timedelta(hours=-3))
agora = datetime.now(timezone.utc)
corte = agora - timedelta(hours=3)

rows = []
for a in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(a, encoding='utf-8', errors='replace'):
        ln = ln.strip()
        if not ln:
            continue
        try:
            d = json.loads(ln)
        except Exception:
            continue
        try:
            d['_t'] = datetime.fromisoformat((d.get('_servidor_quando') or '').replace('Z', '+00:00'))
        except Exception:
            d['_t'] = None
        rows.append(d)

vers = json.load(open('/root/arrancada/versoes.json'))

def brl(t):
    return t.astimezone(BR).strftime('%H:%M:%S') if t else '?'

def ua(d):
    return d.get('_ua') or (d.get('ambiente') or {}).get('ua') or ''

def dono(d):
    u = ua(d)
    return ('Macintosh' in u) or ('iPhone' in u)

own = [d for d in rows if dono(d) and d.get('_t') and d['_t'] >= corte]

print(f"AGORA UTC={agora.isoformat(timespec='seconds')} | Brasilia={agora.astimezone(BR).strftime('%d/%m %H:%M:%S')} | corte={corte.astimezone(BR).strftime('%H:%M:%S')}")
print(f"versoes.json gerado={vers['gerado']} ({len(vers['arquivos'])} arquivos)")
print(f"registros dono na janela: {len(own)}")

for sid in sorted({d.get('sessao') for d in own}):
    rs = sorted([d for d in own if d.get('sessao') == sid], key=lambda d: (d['_t'], d.get('ms_desde_abertura') or 0))
    print('\n' + '=' * 70)
    amb = next((d.get('ambiente') for d in rs if d.get('ambiente')), {}) or {}
    print(f"#{sid}  ({len(rs)} batidas)")
    print(f"  aparelho: {amb.get('plataforma')} tela={amb.get('tela')} jan={amb.get('janela')} dpr={amb.get('dpr')} idioma={amb.get('idioma')} | ua={ua(rs[0]).split(')')[0]}) {ua(rs[0]).split('Version/')[-1][:12] if 'Version/' in ua(rs[0]) else ''}")
    t0, t1 = rs[0]['_t'], rs[-1]['_t']
    a0 = (rs[0].get('ms_desde_abertura') or 0) / 1000
    a1 = (rs[-1].get('ms_desde_abertura') or 0) / 1000
    print(f"  abriu {brl(t0)} (BR) | morreu {brl(t1)} | parede {(t1-t0).total_seconds():.0f}s | cliente +{a0:.0f}s -> +{a1:.0f}s")
    # gaps
    gs = []
    for i in range(1, len(rs)):
        pa = (rs[i-1].get('ms_desde_abertura') or 0) / 1000
        pb = (rs[i].get('ms_desde_abertura') or 0) / 1000
        d = pb - pa
        if d > 4:
            gs.append((pa, pb, d, rs[i]['_t']))
    if gs:
        print(f"  BURACOS >4s: {len(gs)} -> " + "; ".join(f"+{a:.0f}s->+{b:.0f}s ({d:.1f}s, {brl(t)})" for a, b, d, t in gs[:8]))
    else:
        print("  BURACOS >4s: nenhum")
    # scripts/globais/build state (ultimo valor distinto)
    last_scr = last_glo = last_bld = None
    for d in rs:
        for l in (d.get('linhas') or []):
            if '[scripts]' in l:
                last_scr = l
            elif '[globais]' in l:
                last_glo = l
            elif '[build]' in l:
                last_bld = l
    print(f"  scripts: {last_scr}")
    print(f"  globais: {last_glo}")
    if last_bld:
        try:
            cli = json.loads(last_bld.split('[build]', 1)[1].strip())
            dif = []
            for k, v in vers['arquivos'].items():
                if cli.get('arquivos', {}).get(k) != v:
                    dif.append(f"{k}: cliente={cli.get('arquivos',{}).get(k)} != servidor={v}")
            for k in cli.get('arquivos', {}):
                if k not in vers['arquivos']:
                    dif.append(f"{k}: so no cliente")
            print(f"  build que ELE carregou: gerado={cli.get('gerado')} | diff vs versoes.json atual: {dif if dif else 'IDENTICO'}")
        except Exception as e:
            print('  build parse erro', e)
    else:
        print("  build: (sem linha [build])")
    # erros/travas
    errs = [(d['_t'], l) for d in rs for l in (d.get('linhas') or []) if '[erro]' in l or '[log]' in l]
    print(f"  [erro]/[log]: {len(errs)}")
    for t, l in errs[:5]:
        print(f"     {brl(t)} {l[:200]}")
    trav = [(d['_t'], l) for d in rs for l in (d.get('linhas') or []) if '[TRAVA]' in l]
    print(f"  [TRAVA]: {len(trav)}" + (f" | ultima: {trav[-1][1][:120]}" if trav else ''))
    # ultimos 5 eventos
    evs = []
    for d in rs:
        for l in (d.get('linhas') or []):
            if re.search(r'\[(click|touchend|pointerdown|tela|erro)\]', l):
                evs.append(l)
    print("  ULTIMOS EVENTOS:")
    for l in evs[-5:]:
        print("     " + l[:230])
