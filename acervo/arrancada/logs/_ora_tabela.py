#!/usr/bin/env python3
"""Tabela compacta: sessoes do dono nas ultimas 3h -> onde morreu."""
import json, re, glob
from datetime import datetime, timedelta, timezone

ARQ = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))[-1]
AGORA = datetime.now(timezone.utc); DESDE = AGORA - timedelta(hours=3)
def ts(s): return datetime.fromisoformat(s)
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
    k = d.get('sessao')
    e = S.setdefault(k, {'id': k, 'tipo': 'iPhone' if 'iPhone' in ua else 'Mac', 'ab': None,
                         'bats': [], 'linhas': set(), 'amb': {}})
    t = ts(d['_servidor_quando'])
    if d.get('tipo') == 'abertura-principal': e['ab'] = t; e['amb'] = d.get('ambiente', {})
    else: e['bats'].append((t, d.get('ms_desde_abertura', -1), d.get('enviados', 0)))
    for l in d.get('linhas') or []: e['linhas'].add(l)

for e in S.values():
    b = sorted(e['bats']); n = len(b)
    e['ini'] = e['ab'] or (b[0][0] - timedelta(milliseconds=b[0][1]) if b else None)
    e['fim'] = b[-1][0] if b else None
    e['nb'] = n
    e['ms_fim'] = b[-1][1] if b else 0
    e['gaps'] = [(b[i][1] / 1000, (b[i+1][0] - b[i][0]).total_seconds()) for i in range(n-1)
                 if (b[i+1][0] - b[i][0]).total_seconds() > 4]
    ev = sorted([l for l in e['linhas'] if re.search(r'\[(pointerdown|touchend|click|tela)\]', l)], key=msd)
    e['ev'] = ev
    e['ms_ev'] = msd(ev[-1]) if ev else 0

alvo = sorted([e for e in S.values() if e['ini'] and e['ini'] >= DESDE], key=lambda x: x['ini'])
print(f"JANELA {DESDE:%H:%M:%S}-{AGORA:%H:%M:%S} UTC | {len(alvo)} sessoes do dono\n")
print(f"{'sessao':15}{'tipo':7}{'abriu':9}{'fim':9}{'dur':>5}{'bat':>5}{'ult.ev':>7}{'ocioso':>7}  buracos  ultimo evento")
for i, e in enumerate(alvo):
    ev = e['ev'][-1] if e['ev'] else ''
    tag = re.search(r'\[(\w+)\]', ev)
    alvo_lbl = ''
    m = re.search(r'alvo=([^|]{0,38})', ev)
    if m: alvo_lbl = m.group(1).strip()
    elif '[tela]' in ev: alvo_lbl = ev.split(']')[-1].strip()[:32]
    ocioso = e['ms_fim'] / 1000 - e['ms_ev'] / 1000 if e['nb'] else None
    gapstxt = ','.join(f"{s:.0f}s+{g:.0f}s" for s, g in e['gaps']) or '-'
    f2 = e['fim'].strftime('%H:%M:%S') if e['fim'] else '  --   '
    print(f"{e['id']:15}{e['tipo']:7}{e['ini']:%H:%M:%S} {f2} "
          f"{(e['fim']-e['ini']).total_seconds() if e['fim'] else 0:5.0f}{e['nb']:5}"
          f"{e['ms_ev']/1000:7.0f}{(ocioso if ocioso is not None else -1):7.0f}  {gapstxt:12} "
          f"{tag.group(1) if tag else '-':7} {alvo_lbl[:34]}")
print()
for i, e in enumerate(alvo):
    nxt = alvo[i+1]['ini'] if i + 1 < len(alvo) else None
    recarga = f"{nxt:%H:%M:%S} ({(nxt-e['fim']).total_seconds():.0f}s depois)" if nxt and e['fim'] else '-'
    print(f"{e['id']} {e['tipo']:6} morreu {e['fim']:%H:%M:%S} depois de {(e['fim']-e['ini']).total_seconds():.0f}s | proxima sessao: {recarga}")
