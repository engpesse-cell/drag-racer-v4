import json, datetime as dt

ARQ = ["/root/arrancada/logs/acessos-2026-11-17.jsonl",
       "/root/arrancada/logs/acessos-2026-11-18.jsonl"]
def ts(s):
    s = s.replace("Z","+00:00")
    d = dt.datetime.fromisoformat(s)
    return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)

ALVO = "smwla0mq45wln6"
rows=[]
for f in ARQ:
    for ln in open(f, encoding="utf-8", errors="replace"):
        if ALVO not in ln: continue
        o=json.loads(ln); o["_t"]=ts(o["_servidor_quando"]); rows.append(o)
rows.sort(key=lambda o:o["_t"])
t0=rows[0]["_t"]
prev_lines=0
for o in rows:
    t=o.get("tipo")
    if t=="abertura-principal":
        amb=o.get("ambiente") or {}
        print(f"### ABERTURA {o['_t'].isoformat()} ua={amb.get('ua')}")
        print(f"    url={amb.get('url')} tela={amb.get('tela')} janela={amb.get('janela')} dpr={amb.get('dpr')} plataforma={amb.get('plataforma')} ip={o.get('_ip')} referer={o.get('_referer')}")
        continue
    L=o.get("linhas") or []
    print(f"[{o['_t'].strftime('%H:%M:%S.%f')[:-3]}] +{(o['_t']-t0).total_seconds():6.1f}s ms_ab={o.get('ms_desde_abertura')} motivo={o.get('motivo')} enviados={o.get('enviados')} nlin={len(L)}")
    for l in L: print("      ", l)
