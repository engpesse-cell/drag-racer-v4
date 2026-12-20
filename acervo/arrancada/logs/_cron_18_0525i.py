import re, gzip, glob, collections

padrao = re.compile(r'^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) (\S+)[^"]*" (\d{3}) (\d+|-) "([^"]*)" "([^"]*)"')
alvos = ['18/Nov/2026:02:14:', '18/Nov/2026:03:50:', '18/Nov/2026:03:49:', '18/Nov/2026:03:51:']
linhas = []
for f in ['/var/log/nginx/access.log', '/var/log/nginx/access.log.1']:
    try:
        for L in open(f, encoding='utf-8', errors='replace'):
            for a in alvos:
                if a in L:
                    linhas.append(L.rstrip()); break
    except FileNotFoundError:
        pass

print("linhas nginx nos minutos 02:14, 03:49-03:51:", len(linhas))
blocos = collections.defaultdict(list)
for L in linhas:
    m = padrao.match(L)
    if not m: continue
    quando = m.group(2)
    blocos[quando[:17]].append((quando[18:], m.group(3), m.group(4), m.group(5), m.group(6)))
for k in sorted(blocos):
    ev = blocos[k]
    est = collections.Counter(e[3] for e in ev)
    print(f"\n== minuto {k} | {len(ev)} requests | status {dict(est)}")
    for e in ev[:25]:
        print("   ", e[0], e[1], e[2][:60], e[3], e[4])
