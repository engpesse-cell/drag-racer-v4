import re, collections

padrao = re.compile(r'^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) (\S+)[^"]*" (\d{3}) (\d+|-)')
# nginx em CET: 02:14 UTC -> 03:14 CET ; 03:50 UTC -> 04:50 CET
alvos = ['18/Nov/2026:03:13:', '18/Nov/2026:03:14:', '18/Nov/2026:03:15:',
         '18/Nov/2026:04:49:', '18/Nov/2026:04:50:', '18/Nov/2026:04:51:']
linhas = []
for f in ['/var/log/nginx/access.log', '/var/log/nginx/access.log.1']:
    try:
        for L in open(f, encoding='utf-8', errors='replace'):
            if any(a in L for a in alvos):
                linhas.append(L.rstrip())
    except FileNotFoundError:
        pass

print("linhas nginx nos minutos alvo:", len(linhas))
blocos = collections.defaultdict(list)
for L in linhas:
    m = padrao.match(L)
    if not m: continue
    q = m.group(2)
    blocos[q[:17]].append((q[18:], m.group(3), m.group(4), m.group(5), m.group(6)))
for k in sorted(blocos):
    ev = blocos[k]
    print(f"\n== minuto {k} | {len(ev)} reqs | status {dict(collections.Counter(e[3] for e in ev))}")
    for e in ev[:30]:
        print("   ", e[0], e[1], e[2][:70], e[3], e[4])
