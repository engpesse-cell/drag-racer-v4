import json, re, sys
from datetime import datetime, timedelta

ARQ = '/root/arrancada/logs/acessos-2026-11-17.jsonl'

def msd(l):
    m = re.match(r'\+(\d+)ms', l)
    return int(m.group(1)) if m else -1

def ev(l):
    tag = re.search(r'\[(\w+)\]', l).group(1)
    txt = re.sub(r'\s+', ' ', l)
    a = re.search(r'alvo=(.*?)(?:\s*\|\s*topo=|\s*\|\s*acao=|$)', txt)
    alvo = (a.group(1) if a else '').strip()
    alvo = re.sub(r'"[^"]*"', '', alvo).strip() or alvo[:30]
    ctx = ''
    if 'body.corrida-on' in txt:
        m = re.search(r'body\.corrida-on "([^" ]{0,16})', txt)
        ctx = ' [corrida ' + (m.group(1) if m else '?') + ']'
    else:
        m = re.search(r'topo=(?:[^|]*?)(?:div|button|b|span|p|canvas)[.\w#-]*\s*"([^"]{0,22})', txt)
        if m: ctx = ' [' + m.group(1) + ']'
    return f"{msd(l)/1000:.1f}s {tag} {alvo[:30]}{ctx}"

S = {}
for raw in open(ARQ, encoding='utf-8'):
    raw = raw.strip()
    if not raw: continue
    try: d = json.loads(raw)
    except Exception: continue
    ua = d.get('_ua', '')
    if 'Macintosh' not in ua and 'iPhone' not in ua: continue
    k = d['sessao']
    e = S.setdefault(k, {'ua': ua, 'bats': [], 'lin': [], 'ab': None, 'amb': {}})
    t = datetime.fromisoformat(d['_servidor_quando'])
    if d.get('tipo') == 'abertura-principal':
        e['ab'] = t; e['amb'] = d.get('ambiente', {})
    else:
        e['bats'].append((d.get('ms_desde_abertura', -1), t))
    for l in d.get('linhas') or []:
        if l not in e['lin']: e['lin'].append(l)

ordem = sys.argv[1:]
for k in ordem:
    e = S[k]; b = sorted(e['bats'])
    tipo = 'MAC-Safari18.5' if 'Macintosh' in e['ua'] else 'iPhone-safari17'
    if b:
        t0 = b[0][1] - timedelta(milliseconds=b[0][0]); fim = b[-1][1]
        dur = b[-1][0] / 1000.0
        p = f"1a +{b[0][0]/1000:.0f}s / ultima +{b[-1][0]/1000:.0f}s / {len(b)} batidas"
    else:
        t0 = fim = e['ab']; dur = 0; p = "NENHUMA batida"
    print(f"### {k} {tipo} idioma={e['amb'].get('idioma')} dpr={e['amb'].get('dpr')} tela={e['amb'].get('tela')} janela={e['amb'].get('janela')}")
    print(f"1) abre {(t0).strftime('%H:%M:%S')}Z | {p} | dur {dur:.0f}s | morre {fim.strftime('%H:%M:%S')}Z")
    gaps = [(x[0] / 1000, (y[1] - x[1]).total_seconds(), (y[0] - x[0]) / 1000) for x, y in zip(b, b[1:]) if (y[1] - x[1]).total_seconds() > 4]
    print("2) " + ("BURACOS: " + " ; ".join(f"{g[0]:.0f}s->{g[0]+g[1]:.0f}s parede+{g[1]:.1f}s jogo+{g[2]:.1f}s" for g in gaps) if gaps else "buraco >4s: nenhum (cadencia 2s intacta ate o fim)"))
    sc = [l for l in e['lin'] if '[scripts]' in l]; gl = [l for l in e['lin'] if '[globais]' in l]
    print("3) " + (sc[-1] if sc else "[scripts] AUSENTE (nao chegou a instrumentar)"))
    print("4) " + (gl[-1] if gl else "[globais] AUSENTE"))
    bl = [l for l in e['lin'] if '[build]' in l]
    print("5) " + ("build lido: " + re.search(r'"gerado":"([^"]+)"', bl[-1]).group(1) if bl else "build NAO lido (morreu antes de versoes.json)"))
    evs = sorted([l for l in e['lin'] if re.search(r'\[(pointerdown|touchend|click|tela)\]', l)], key=msd)
    print("6) ultimos 5: " + " | ".join(ev(l) for l in evs[-5:]) if evs else "6) nenhum evento")
    print()
