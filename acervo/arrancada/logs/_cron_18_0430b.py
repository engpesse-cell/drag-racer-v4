import json, glob, datetime, collections

now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)

def parse(ts):
    try:
        return datetime.datetime.fromisoformat(ts.replace("Z", "+00:00"))
    except Exception:
        return None

sessions = collections.defaultdict(list)
for f in sorted(glob.glob("/root/arrancada/logs/acessos-*.jsonl")):
    for line in open(f, errors="replace"):
        line = line.strip()
        if not line: continue
        try: j = json.loads(line)
        except Exception: continue
        amb = j.get("ambiente") or {}
        ua = amb.get("ua") or j.get("_ua") or ""
        if not ("Macintosh" in ua or "iPhone" in ua): continue
        ts = parse(amb.get("quando") or "") or parse(j.get("_servidor_quando") or "")
        if ts is None: continue
        sessions[j.get("sessao") or "sem-id"].append({"ts": ts, "j": j, "ua": ua})

# sessoes com atividade na janela
win = []
for sess, evs in sessions.items():
    evs.sort(key=lambda e: e["ts"])
    if evs[-1]["ts"] >= cut:
        win.append((sess, evs))
win.sort(key=lambda x: x[1][0]["ts"])
print("SESSOES DO DONO NA JANELA:", len(win))
for sess, evs in win:
    first, last = evs[0]["ts"], evs[-1]["ts"]
    dur = (last - first).total_seconds()
    tipos = collections.Counter(e["j"].get("tipo") for e in evs)
    amb = evs[0]["j"].get("ambiente") or {}
    print(f"\n### {sess} | {amb.get('plataforma')} | tela {amb.get('tela')} | janela {amb.get('janela')}")
    print(f"  abre {first.astimezone():%H:%M:%S} UTC -> ultima {last.astimezone():%H:%M:%S} UTC | dur {dur:.0f}s | {len(evs)} eventos | {dict(tipos)}")
    gaps = []
    for a, b in zip(evs, evs[1:]):
        g = (b["ts"] - a["ts"]).total_seconds()
        if g > 4:
            gaps.append((a["ts"], b["ts"], g))
    print("  buracos>4s:", [(f"{a:%H:%M:%S}->{b:%H:%M:%S}", round(g,1), f"em+{(a-evs[0]['ts']).total_seconds():.0f}s") for a,b,g in gaps][:6])
