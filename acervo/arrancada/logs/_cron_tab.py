import json, datetime, collections

PATH = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
now = datetime.datetime.now(datetime.timezone.utc)
ini = now - datetime.timedelta(hours=3)

def ts(s):
    return datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))

rows = []
with open(PATH, encoding="utf-8", errors="replace") as f:
    for ln in f:
        ln = ln.strip()
        if ln:
            try: rows.append(json.loads(ln))
            except Exception: pass

def ua_of(d):
    return d.get("_ua") or (d.get("ambiente") or {}).get("ua") or ""

def is_owner(d):
    u = ua_of(d)
    return "Macintosh" in u or "iPhone" in u

w = []
for d in rows:
    q = d.get("_servidor_quando")
    if not q: continue
    t = ts(q)
    if t >= ini and is_owner(d):
        w.append((t, d))

sess = collections.OrderedDict()
for t, d in w:
    sess.setdefault(d.get("sessao") or "sem-id", []).append((t, d))

print(f"janela {ini:%H:%M}–{now:%H:%M} UTC | linhas dono: {len(w)} | sessoes: {len(sess)}\n")
print(f"{'sessao':16} {'ini':8} {'fim':8} {'dur':>5} {'n':>4}  {'plat':10} {'tela':9} {'UA'}")
print("-"*100)
for s, evs in sess.items():
    evs.sort(key=lambda x: x[0])
    t0, t1 = evs[0][0], evs[-1][0]
    d = evs[-1][1]
    amb = d.get("ambiente") or {}
    plat = amb.get("plataforma") or "-"
    tela = amb.get("tela") or "-"
    ua = ua_of(d)
    tag = "Mac" if "Macintosh" in ua else "iPhone"
    ver = ua.split("Version/")[-1].split(" ")[0] if "Version/" in ua else "?"
    print(f"{s:16} {t0:%H:%M:%S} {t1:%H:%M:%S} {(t1-t0).total_seconds():5.0f} {len(evs):4d}  {plat:10} {tela:9} {tag} {ver}")
