import json, datetime, collections

PATH = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
now = datetime.datetime.now(datetime.timezone.utc)
ini = now - datetime.timedelta(hours=3)

def ts(s): return datetime.datetime.fromisoformat(s.replace("Z","+00:00"))

rows=[]
with open(PATH, encoding="utf-8", errors="replace") as f:
    for ln in f:
        ln=ln.strip()
        if ln:
            try: rows.append(json.loads(ln))
            except Exception: pass

def ua_of(d): return d.get("_ua") or (d.get("ambiente") or {}).get("ua") or ""

# fingerprint: real owner = MacIntel + desktop screen + real dpr
print("FINGERPRINTS das sessoes com UA Mac/iPhone na janela:")
seen={}
for d in rows:
    q=d.get("_servidor_quando")
    if not q: continue
    if ts(q) < ini: continue
    u=ua_of(d)
    if "Macintosh" not in u and "iPhone" not in u: continue
    amb=d.get("ambiente") or {}
    if not amb: continue
    k=(d.get("sessao"), amb.get("plataforma"), amb.get("tela"), amb.get("dpr"), amb.get("toque"), amb.get("memoria"), amb.get("idioma"), amb.get("janela"))
    seen.setdefault(k,[]).append(ts(q))
for k,v in sorted(seen.items(), key=lambda x: min(x[1])):
    print(f"  {str(k[0]):16} plat={str(k[1]):12} tela={str(k[2]):9} dpr={k[3]} toque={k[4]} mem={k[5]} idioma={k[6]} janela={k[7]}  ({len(v)} batidas)")
