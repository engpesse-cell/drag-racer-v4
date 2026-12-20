import json, collections, datetime, re

F = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
NOW = datetime.datetime(2026, 11, 17, 14, 38, 45, tzinfo=datetime.timezone.utc)
JANELA = NOW - datetime.timedelta(hours=3)
VERSOES = '/var/www/bancada/versoes.json'

def ts(s): return datetime.datetime.fromisoformat(s.replace('Z', '+00:00'))

live = json.load(open(VERSOES))

sess = collections.OrderedDict()
with open(F) as f:
    for linha in f:
        linha = linha.strip()
        if not linha: continue
        try: d = json.loads(linha)
        except Exception: continue
        if '_servidor_quando' not in d: continue
        sess.setdefault(d.get('sessao','?'), []).append(d)

owner = []
for sid, lst in sess.items():
    ua = lst[0].get('_ua','')
    if not ('Macintosh' in ua or 'iPhone' in ua): continue
    t0 = ts(lst[0]['_servidor_quando']); t1 = ts(lst[-1]['_servidor_quando'])
    if t1 < JANELA: continue
    owner.append((sid, lst, ua, t0, t1))
owner.sort(key=lambda x: x[3])

print('### BUILD VIVO (versoes.json servido em /var/www/bancada)')
print('gerado=%s arquivos=%s' % (live.get('gerado'), json.dumps(live.get('arquivos'), ensure_ascii=False)))
print()

for sid, lst, ua, t0, t1 in owner:
    ap = 'iPhone' if 'iPhone' in ua else 'Mac'
    dur = (t1 - t0).total_seconds()
    print('=' * 78)
    print('SESSAO %s  [%s]  %s -> %s  dur=%.0fs  batidas=%d' % (
        sid, ap, t0.strftime('%H:%M:%S'), t1.strftime('%H:%M:%S'), dur, len(lst)))
    amb = lst[0].get('ambiente') or {}
    print('  url=%s tela=%s dpr=%s' % (amb.get('url'), amb.get('tela'), amb.get('dpr')))
    # motivos
    motivos = collections.Counter(d.get('motivo') for d in lst)
    print('  motivos=%s  ms_final=%s' % (dict(motivos), lst[-1].get('ms_desde_abertura')))
    # gaps
    times = [ts(d['_servidor_quando']) for d in lst]
    gaps = []
    for i in range(1, len(times)):
        g = (times[i] - times[i-1]).total_seconds()
        if g > 4:
            gaps.append((times[i-1], times[i], g, lst[i].get('ms_desde_abertura')))
    print('  BURACOS>4s: %d' % len(gaps))
    for a, b, g, ms in gaps[:40]:
        print('     %s -> %s  gap=%.1fs (morreu em ms_desde_abertura=%s)' % (
            a.strftime('%H:%M:%S'), b.strftime('%H:%M:%S'), g, ms))
    # linhas do primeiro pacote com conteudo
    usadas = set()
    for chave, rot in (('scripts','[scripts]'), ('globais','[globais]'), ('build','[build]')):
        achou = False
        for d in lst:
            for l in d.get('linhas') or []:
                if rot in l:
                    print('  %s: %s' % (rot, l[:600]))
                    achou = True
                    if chave == 'build':
                        try:
                            m = re.search(r'\[build\] (\{.*\})', l)
                            b = json.loads(m.group(1))
                            print('     BUILD reportado: gerado=%s' % b.get('gerado'))
                            dif = {k:(v, live['arquivos'].get(k)) for k,v in b.get('arquivos',{}).items()
                                   if live['arquivos'].get(k) != v}
                            print('     BUILD difere do versoes.json vivo: %s' % (dif if dif else 'IDENTICO'))
                        except Exception as e:
                            print('     (erro parse build: %s)' % e)
                    break
            if achou: break
        if not achou:
            print('  %s: NAO REGISTRADO' % rot)
    # eventos (nao batida) ultimos
    ev = []
    for d in lst:
        for l in d.get('linhas') or []:
            if any(x in l for x in ('[pointerdown]','[click]','[tela]','[toque]','[touch]','[erro]','[error]')):
                ev.append((d.get('ms_desde_abertura'), l))
    seen = []
    for ms, l in ev:
        if not seen or seen[-1][1] != l:
            seen.append((ms, l))
    print('  ULTIMOS EVENTOS (5):')
    for ms, l in seen[-5:]:
        print('     %s' % l[:300])
    if not seen:
        print('     (nenhum evento de tela/clique)')
    # ultima linha crua (o que estava acontecendo)
    print('  ULTIMAS LINHAS CRUAS:')
    for l in (lst[-1].get('linhas') or [])[-3:]:
        print('     %s' % l[:300])
