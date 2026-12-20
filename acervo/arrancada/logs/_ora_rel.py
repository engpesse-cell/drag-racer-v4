#!/usr/bin/env python3
"""Relatorio final: sessoes do dono, ultimas 3h, formato de saida."""
import json, re, glob
from datetime import datetime, timedelta, timezone

ARQ = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))[-1]
AGORA = datetime.now(timezone.utc); DESDE = AGORA - timedelta(hours=3)
def msd(l):
    m = re.match(r'\+(\d+)ms', l); return int(m.group(1)) if m else -1

S = {}
for raw in open(ARQ, encoding='utf-8'):
    raw = raw.strip()
    if not raw: continue
    try: d = json.loads(raw)
    except Exception: continue
    ua = d.get('_ua', '')
    if 'Macintosh' not in ua and 'iPhone' not in ua: continue
    t = datetime.fromisoformat(d['_servidor_quando'])
    if t < DESDE: continue
    k = d.get('sessao')
    e = S.setdefault(k, {'t': 'iPhone' if 'iPhone' in ua else 'Mac', 'ab': None, 'bats': [], 'L': set()})
    if d.get('tipo') == 'abertura-principal': e['ab'] = t
    else: e['bats'].append((t, d.get('ms_desde_abertura', -1), d.get('enviados', 0)))
    for l in d.get('linhas') or []: e['L'].add(l)

def curto(ev):
    tag = re.search(r'\[(\w+)\]', ev).group(1)
    m = re.search(r'alvo=([^|]{0,60})', ev)
    lbl = m.group(1).strip() if m else ev.split(']', 1)[1].strip()
    lbl = re.sub(r'\s+', ' ', lbl).replace('\\"', '"')
    # tempo de corrida no texto do topo (body.corrida-on "26.236s402 / 402 m")
    rc = re.search(r'corrida-on "([\d.]+)s(\d+) / 402 m', ev)
    extra = f' [pista: {rc.group(1)}s {rc.group(2)}/402m]' if rc else ''
    return f'+{msd(ev)/1000:.0f}s {tag} ({lbl[:44]}){extra}'

ordem = sorted(S.items(), key=lambda kv: kv[1]['ab'] or kv[1]['bats'][0][0])
for i, (k, e) in enumerate(ordem, 1):
    b = sorted(e['bats']); e['fim'] = b[-1][0] if b else None; e['nb'] = len(b)
    dur = (e['fim'] - e['ab']).total_seconds() if e['fim'] and e['ab'] else 0
    a1 = e['ab'].strftime('%H:%M:%S') if e['ab'] else '??:??:??'
    a2 = e['fim'].strftime('%H:%M:%S') if e['fim'] else 'NUNCA'
    print('-' * 70)
    print(f"{i}) {a1} -> {a2}  ({dur:.0f}s, {e['nb']} batidas)  {e['t']}  id={k}")
    gs = [(b[j][1]/1000, (b[j+1][0]-b[j][0]).total_seconds()) for j in range(len(b)-1) if (b[j+1][0]-b[j][0]).total_seconds() > 4]
    if e['nb']:
        print("   buracos>4s: " + ('; '.join(f"de {s:.0f}s a {s+g:.0f}s ({g:.1f}s)" for s, g in gs) if gs else 'nenhum'))
    else:
        print("   buracos>4s: -- (nenhuma batida chegou)")
    sc = sorted([l for l in e['L'] if '[scripts]' in l], key=msd)
    gl = sorted([l for l in e['L'] if '[globais]' in l], key=msd)
    print("   scripts: " + (re.sub(r'\s+', ' ', sc[-1].split(']', 1)[1]).strip() if sc else 'nao registrou'))
    print("   globais: " + (re.sub(r'\s+', ' ', gl[-1].split(']', 1)[1]).strip() if gl else 'nao registrou'))
    tr = [l for l in e['L'] if '[TRAVA]' in l]
    if tr:
        mx = max(int(re.search(r'de (\d+)ms', l).group(1)) for l in tr)
        print(f"   TRAVA: {len(tr)} tarefas longas >200ms, a maior {mx}ms")
    ev = sorted([l for l in e['L'] if re.search(r'\[(pointerdown|touchend|click|tela)\]', l)], key=msd)[-5:]
    print("   ultimos: " + (' | '.join(curto(x) for x in ev) if ev else 'nenhum'))
    pr = sorted([l for l in e['L'] if '[promise]' in l or 'console.warn' in l], key=msd)
    if pr: print("   erro: " + ' | '.join(f'+{msd(l)/1000:.0f}s ' + l.split(']', 1)[1].strip()[:60] for l in pr))
