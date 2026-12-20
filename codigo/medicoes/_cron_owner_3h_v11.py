#!/usr/bin/env python3
import json, glob, re, os
from datetime import datetime, timezone, timedelta

now = datetime.now(timezone.utc)
cut = now - timedelta(hours=3)

rows = []
for f in glob.glob('/root/arrancada/logs/acessos-*.jsonl'):
    with open(f, 'r', errors='replace') as fh:
        for i, line in enumerate(fh):
            line = line.strip()
            if not line:
                continue
            try:
                d = json.loads(line)
            except Exception:
                continue
            ts = d.get('_servidor_quando') or ''
            ua = (d.get('_ua') or '') + ' ' + ((d.get('ambiente') or {}).get('ua') or '')
            owner = ('Macintosh' in ua) or ('iPhone' in ua)
            rows.append((ts, d, owner, f, i))

print(f"NOW_UTC   = {now.isoformat()}")
print(f"CUTOFF_UTC= {cut.isoformat()}")
print(f"total linhas parseadas = {len(rows)}")
owner_rows = [r for r in rows if r[2]]
print(f"linhas com UA do dono (todo o arquivo) = {len(owner_rows)}")

# window
def parse(ts):
    try:
        return datetime.fromisoformat(ts.replace('Z', '+00:00'))
    except Exception:
        return None

inwin = []
for ts, d, owner, f, i in owner_rows:
    t = parse(ts)
    if t and t >= cut:
        inwin.append((t, d))

print(f"linhas do dono nas ultimas 3h = {len(inwin)}")
if not inwin:
    print("RESULTADO: sem acesso novo do dono")
    raise SystemExit(0)

sessoes = {}
for t, d in inwin:
    sessoes.setdefault(d.get('sessao') or 'sem-id', []).append((t, d))

print(f"sessoes do dono na janela = {len(sessoes)}")
print("=" * 70)

for sid, evs in sorted(sessoes.items(), key=lambda kv: kv[1][0][0]):
    evs.sort(key=lambda x: x[0])
    t0, t1 = evs[0][0], evs[-1][0]
    dur = (t1 - t0).total_seconds()
    amb = evs[-1][1].get('ambiente') or {}
    print(f"\n### SESSAO {sid}")
    print(f"ua_first  = {(evs[0][1].get('_ua') or '')[:90]}")
    print(f"plataforma= {amb.get('plataforma')} tela={amb.get('tela')} janela={amb.get('janela')} dpr={amb.get('dpr')} toque={amb.get('toque')} mem={amb.get('memoria')}")
    print(f"abertura  = {t0.isoformat()}  ultima = {t1.isoformat()}  dur={dur:.0f}s  linhas={len(evs)}")
    tipos = {}
    for t, d in evs:
        k = d.get('tipo', '?') + '/' + (d.get('motivo') or '')
        tipos[k] = tipos.get(k, 0) + 1
    print(f"tipos     = {tipos}")

    # gaps entre batidas
    bat = [(t, d) for t, d in evs if d.get('tipo') == 'batida']
    print(f"batidas   = {len(bat)}")
    if len(bat) >= 2:
        gaps = []
        for (ta, da), (tb, db) in zip(bat, bat[1:]):
            g = (tb - ta).total_seconds()
            if g > 4.0:
                gaps.append((g, (ta - t0).total_seconds(), (tb - t0).total_seconds()))
        if gaps:
            print(f"BURACOS >4s = {len(gaps)}")
            for g, a, b in gaps:
                print(f"   gap {g:.1f}s  entre +{a:.0f}s e +{b:.0f}s")
        else:
            print("BURACOS >4s = nenhum")
    else:
        print("BURACOS    = nao aplicavel (menos de 2 batidas -> aba morreu na abertura)")

    # scripts / globais / build - use the LAST occurrence in session
    for chave in ('[scripts]', '[globais]', '[build]', '[tempo]', '[erro]', '[error]'):
        achados = []
        for t, d in evs:
            for ln in (d.get('linhas') or []):
                if chave in ln:
                    achados.append((t, ln))
        if achados:
            print(f"{chave} (ultima, {len(achados)}x):")
            print("   " + achados[-1][1][:400])

    # ultimos 5 eventos de interacao
    ev = []
    for t, d in evs:
        for ln in (d.get('linhas') or []):
            if any(k in ln for k in ('[pointerdown]', '[click]', '[tela]', '[touch]', '[tecla]', '[erro]', '[error]', '[TRAVA]')):
                if '[TRAVA]' in ln:
                    continue
                ev.append((t, ln))
    print("ULTIMOS EVENTOS:")
    for t, ln in ev[-5:]:
        print(f"   +{(t - t0).total_seconds():.0f}s  {ln[:240]}")

    # trava (long tasks)
    travas = []
    for t, d in evs:
        for ln in (d.get('linhas') or []):
            m = re.search(r'\[TRAVA\] tarefa longa de (\d+)ms', ln)
            if m:
                travas.append((t, int(m.group(1)), ln))
    if travas:
        pior = max(travas, key=lambda x: x[1])
        print(f"TRAVAS(longtask) = {len(travas)}  pior={pior[1]}ms em +{(pior[0]-t0).total_seconds():.0f}s")
    else:
        print("TRAVAS(longtask) = nenhuma")
