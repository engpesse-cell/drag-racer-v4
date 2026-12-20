import re

pat = re.compile(r'^(\S+) - - \[([^\]]+)\] "(\S+) (\S+)[^"]*" (\d{3}) (\d+) "([^"]*)" "([^"]*)"')
ip = "177.183.214.214"
alvo = ("18/Nov/2026:00:56", "18/Nov/2026:01:27", "18/Nov/2026:02:01")

for f in ("/var/log/nginx/access.log", "/var/log/nginx/access.log.1"):
    try:
        fh = open(f, errors="replace")
    except Exception:
        continue
    for ln in fh:
        if not ln.startswith(ip):
            continue
        m = pat.match(ln)
        if not m:
            continue
        _, t, meth, path, st, sz, ref, ua = m.groups()
        if "_lab" in path and any(t.startswith(a) for a in alvo):
            print(t, meth, path, st, "| referer:", ref)
    fh.close()
