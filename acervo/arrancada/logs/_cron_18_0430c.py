import json, glob, datetime, collections

def parse(ts):
    try: return datetime.datetime.fromisoformat(ts.replace("Z","+00:00"))
    except Exception: return None

targets = {"smwlf1nxmnjjrs", "smwlhn5cdeomyv"}
rows=[]
for f in sorted(glob.glob("/root/arrancada/logs/acessos-*.jsonl")):
    for line in open(f, errors="replace"):
        line=line.strip()
        if not line: continue
        try: j=json.loads(line)
        except Exception: continue
        amb=j.get("ambiente") or {}
        ua=amb.get("ua") or j.get("_ua") or ""
        if not ("Macintosh" in ua or "iPhone" in ua): continue
        ts=parse(amb.get("quando") or "") or parse(j.get("_servidor_quando") or "")
        rows.append((ts,j,ua,f))

for t in targets:
    evs=[r for r in rows if r[1].get("sessao")==t]
    print("="*70)
    print("SESSAO",t)
    for ts,j,ua,f in evs:
        amb=j.get("ambiente") or {}
        print(f"--- {ts} ({ts.astimezone():%H:%M:%S} CET) tipo={j.get('tipo')} motivo={j.get('motivo')} ms={j.get('ms_desde_abertura')} enviados={j.get('enviados')}")
        print("    ip=",j.get("_ip"),"ref=",j.get("_referer"))
        print("    ua=",ua[:130])
        print("    amb=",{k:amb.get(k) for k in ("url","plataforma","tela","janela","dpr","toque","memoria","idioma")})
        for l in (j.get("linhas") or []): print("     L:",l[:240])
