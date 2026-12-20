import re, hashlib, glob, os, datetime

ip = "177.183.214.214"
pat = re.compile(r'^(\S+) - - \[([^\]]+)\] "(\S+) (\S+)[^"]*" (\d{3}) (\d+)')
ult = []
for f in ("/var/log/nginx/access.log",):
    for ln in open(f, errors="replace"):
        if not ln.startswith(ip):
            continue
        m = pat.match(ln)
        if not m:
            continue
        _, t, meth, path, st, sz = m.groups()
        ult.append((t, meth, path, st))
print("total requisicoes do IP hoje:", len(ult))
print("ultimas 12:")
for u in ult[-12:]:
    print("  ", u)
print()
print("GETs de '/' do IP (todas, hoje):")
for t, meth, path, st in ult:
    if path == "/" and meth == "GET":
        print("  ", t, st)
print()
print("=== hash curto dos hub.js/pista.js em disco ===")
for p in glob.glob("/root/**/hub.js", recursive=True) + glob.glob("/root/**/pista.js", recursive=True):
    try:
        h = hashlib.md5(open(p, "rb").read()).hexdigest()[:8]
    except Exception:
        continue
    mt = datetime.datetime.fromtimestamp(os.path.getmtime(p)).strftime("%m-%d %H:%M")
    print(f"  {p}  md5[0:8]={h}  mtime={mt}")
