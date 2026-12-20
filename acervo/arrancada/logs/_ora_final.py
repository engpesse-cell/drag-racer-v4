#!/usr/bin/env python3
"""Relatorio detalhado: sessoes do DONO (Macintosh/iPhone) ultimas 3h."""
import json, re, glob, sys
from datetime import datetime, timedelta, timezone

ARQ = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))[-1]
AG = datetime.now(timezone.utc); DE = AG - timedelta(hours=3)
VER = json.load(open('/root/arrancada/versoes.json'))
G = VER['arquivos']

def ts(s): return datetime.fromisoformat(s)
def msd(l):
    m = re.match(r'\+(\d+)ms', l)
    return int(m.group(1)) if m else -1
def curto(s, n=110):
    s = re.sub(r'\s+', ' ', s or '')
    m = re.search(r'(acao=[^|]*)', s)
    alvo = re.search(r'alvo=([^|]*)', s)
    base = f"alvo={alvo.group(1).strip() if alvo else '?'}"
    if m: base += ' | ' + m.group(1).strip()[:60]
    return base[:n]

S = {}
for raw in open(ARQ, encoding='utf-8'):
    raw = raw.strip()
    if not raw: continue
    try: d = json.loads(raw)
    except Exception: continue
    ua = d.get('_ua', '')
    if 'Macintosh' not in ua and 'iPhone' not in ua: continue
    k = d.get('sessao')
    e = S.setdefault(k, {'id': k, 'ua': ua, 'tipo': 'iPhone' if 'iPhone' in ua else 'Mac',
                         'ini': None, 'amb': {}, 'bats': [], 'lin': [], 'abertura_srv': None})
    t = ts(d['_servidor_quando'])
    if d.get('tipo') == 'abertura-principal':
        e['abertura_srv'] = t; e['amb'] = d.get('ambiente', {})
    else:
        e['bats'].append((d.get('ms_desde_abertura', -1), t, d.get('enviados', 0), d.get('motivo')))
    for l in d.get('linhas') or []:
        if l not in e['lin']: e['lin'].append(l)

for e in S.values():
    e['bats'].sort()
    if e['bats']:
        e['t0'] = e['bats'][0][1] - timedelta(milliseconds=e['bats'][0][0]) if e['bats'][0][0] >= 0 else e['bats'][0][1]
        e['fim'] = e['bats'][-1][1]
        e['dur'] = e['bats'][-1][0] / 1000.0
    else:
        e['t0'] = e['abertura_srv']; e['fim'] = e['abertura_srv']; e['dur'] = 0

alvo = sorted([e for e in S.values() if e['t0'] and e['t0'] >= DE], key=lambda e: e['t0'])
print(f"AGORA={AG:%H:%M:%S}Z  JANELA>= {DE:%H:%M:%S}Z | arquivo={ARQ.split('/')[-1]}")
print(f"versoes.json gerado={VER['gerado']}  ({len(G)} arquivos)\n")

for e in alvo:
    b = e['bats']
    print('=' * 78)
    print(f"### {e['id']} [{e['tipo']}] abre {e['t0']:%H:%M:%S}Z ({(e['t0']-timedelta(hours=3)):%H:%M} BRT) | dur {e['dur']:.0f}s | fim {e['fim']:%H:%M:%S}Z | batidas {len(b)}")
    print(f"    tela={e['amb'].get('tela')} janela={e['amb'].get('janela')} dpr={e['amb'].get('dpr')} toque={e['amb'].get('toque')} idioma={e['amb'].get('idioma')}")
    if not b:
        print("    SEM BATIDA (nunca chegou a batida de 2s) -> morreu no carregamento")
    gaps = []
    for (m1, t1, n1, _), (m2, t2, n2, _) in zip(b, b[1:]):
        dt = (t2 - t1).total_seconds(); dj = (m2 - m1) / 1000.0
        if dt > 4: gaps.append((m1 / 1000.0, dt, dj, n1, n2))
    print(f"    buracos >4s: {len(gaps)}" + ("" if not gaps else ""))
    for seg, dt, dj, n1, n2 in gaps:
        print(f"      seg {seg:.0f}s->{seg+dt:.0f}s : {dt:.1f}s sem batida (relogio do jogo andou {dj:.1f}s, enviados {n1}->{n2})")
    sc = [l for l in e['lin'] if '[scripts]' in l]
    gl = [l for l in e['lin'] if '[globais]' in l]
    print(f"    scripts : {sc[-1] if sc else 'AUSENTE'}")
    print(f"    globais : {gl[-1] if gl else 'AUSENTE'}")
    bl = [l for l in e['lin'] if '[build]' in l]
    if bl:
        try:
            rep = json.loads(re.search(r'\{.*\}', bl[-1]).group(0))
        except Exception:
            rep = None
        if rep:
            dif = [k for k in set(list(rep['arquivos']) + list(G)) if rep['arquivos'].get(k) != G.get(k)]
            print(f"    build reportado: gerado={rep.get('gerado')} | div={dif if dif else 'IDENTICO ao versoes.json'}")
        else:
            print(f"    build: {bl[-1][:160]}")
    else:
        print("    build: AUSENTE (nao chegou a ler versoes.json)")
    ev = sorted([l for l in e['lin'] if re.search(r'\[(pointerdown|touchend|click|tela)\]', l)], key=msd)
    print(f"    eventos: {len(ev)} | ultimos 5:")
    for l in ev[-5:]:
        tag = re.search(r'\[(\w+)\]', l).group(1)
        print(f"      +{msd(l)/1000:6.1f}s {tag:12} {curto(l,120)}")
    if ev:
        print(f"    ULTIMO SINAL: +{msd(ev[-1])/1000:.1f}s ({ev[-1].split(']')[0][1:]})")
