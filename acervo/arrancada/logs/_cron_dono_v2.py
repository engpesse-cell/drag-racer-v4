#!/usr/bin/env python3
import json, glob, re
from datetime import datetime, timedelta, timezone

LOGS = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
NOW = datetime.now(timezone.utc)
CUT = NOW - timedelta(hours=3)
VER = json.load(open('/root/arrancada/versoes.json'))
VERA = VER['arquivos']

rows = []
for fp in LOGS:
    with open(fp, errors='replace') as f:
        for i, l in enumerate(f, 1):
            if 'Macintosh' not in l and 'iPhone' not in l: continue
            try: d = json.loads(l)
            except: continue
            ua = d.get('_ua') or ''
            if 'Macintosh' not in ua and 'iPhone' not in ua: continue
            ts = d.get('_servidor_quando')
            try: t = datetime.fromisoformat(ts)
            except: continue
            if t.tzinfo is None: t = t.replace(tzinfo=timezone.utc)
            d['_t'] = t
            rows.append(d)

win = [r for r in rows if r['_t'] >= CUT]
sess = {}
for r in win: sess.setdefault(r.get('sessao') or 'sem-id', []).append(r)

def who(rs):
    amb = {}
    for r in rs:
        a = r.get('ambiente') or {}
        if a: amb = a
    plat = amb.get('plataforma','?'); tela = amb.get('tela','?'); dpr = amb.get('dpr','?')
    toque = str(amb.get('toque','?'))
    real = (plat == 'MacIntel' and tela == '1440x900')
    return plat, tela, dpr, toque, real

print("JANELA UTC", CUT.isoformat(), "->", NOW.isoformat())
for sid, rs in sorted(sess.items(), key=lambda kv: kv[1][0]['_t']):
    rs.sort(key=lambda x: x['_t'])
    plat, tela, dpr, toque, real = who(rs)
    dur = (rs[-1]['_t']-rs[0]['_t']).total_seconds()
    print(f"\n### SID={sid} bat={len(rs)} {rs[0]['_t'].strftime('%H:%M:%S')}->{rs[-1]['_t'].strftime('%H:%M:%S')} UTC dur={dur:.0f}s plat={plat} tela={tela} dpr={dpr} toque={toque} REAL={'SIM' if real else 'NAO'}")
    # gaps
    gaps = [( (b['_t']-a['_t']).total_seconds(), a, b) for a,b in zip(rs, rs[1:])]
    big = [g for g in gaps if g[0] > 4]
    print(f"  gaps>4s: {len(big)}" + ("" if not big else " -> " + " | ".join(f"{g[0]:.1f}s@{g[1]['_t'].strftime('%H:%M:%S')}(ab={g[1].get('ms_desde_abertura')}->{g[2].get('ms_desde_abertura')})" for g in big[:8])))
    # scripts/globais/tempo/build from first batida with content
    scripts = glob_ = tempo = build = None
    for r in rs:
        for ln in (r.get('linhas') or []):
            if '[scripts]' in ln and not scripts: scripts = ln
            if '[globais]' in ln and not glob_: glob_ = ln
            if '[tempo]' in ln and not tempo: tempo = ln
            if '[build]' in ln and not build: build = ln
    print("  scripts:", scripts)
    print("  globais:", glob_)
    print("  tempo:", tempo)
    if build:
        try:
            bj = json.loads(build.split('[build] ',1)[1])
            same = sum(1 for k,v in bj['arquivos'].items() if VERA.get(k)==v)
            diff = {k:(v, VERA.get(k)) for k,v in bj['arquivos'].items() if VERA.get(k)!=v}
            print(f"  build do navegador gerado={bj['gerado']} vs versoes.json gerado={VER['gerado']} | iguais={same}/{len(bj['arquivos'])} | difs={len(diff)}")
            for k,(v,cur) in list(diff.items())[:12]: print(f"     {k}: dele={v} atual={cur}")
        except Exception as e: print("  build parse err", e, build[:200])
    # all events (dedup consecutive by content) tail
    ev = []
    for r in rs:
        for ln in (r.get('linhas') or []):
            m = re.match(r'\+(\d+)ms\s+\[([^\]]+)\]\s*(.*)', ln)
            if not m: continue
            tag = m.group(2)
            if tag in ('click','pointerdown','tela','TRAVA','erro','error','pointerup','touch','key','virada'):
                ev.append((m.group(1), tag, m.group(3), r['_t']))
    # dedup consecutive identical (buffers resend)
    ded = []
    for e in ev:
        if ded and ded[-1][0]==e[0] and ded[-1][1]==e[1] and ded[-1][2]==e[2]: continue
        ded.append(e)
    print(f"  eventos unicos={len(ded)} | AMOSTRA 5 primeiros: {[(e[0],e[1],e[2][:40]) for e in ded[:5]]}")
    print(f"  ULTIMOS 5:")
    for e in ded[-5:]:
        print(f"    +{e[0]}ms [{e[1]}] {e[2][:150]}")
