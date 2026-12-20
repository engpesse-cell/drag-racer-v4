import json, datetime

PATH = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)

def ts(r):
    s = r.get("_servidor_quando")
    return datetime.datetime.fromisoformat(s.replace("Z","+00:00")) if s else None

rows=[]
with open(PATH, encoding="utf-8", errors="replace") as f:
    for i,line in enumerate(f,1):
        line=line.strip()
        if not line: continue
        try: r=json.loads(line)
        except Exception: continue
        u=r.get("_ua","")
        if "Macintosh" in u or "iPhone" in u:
            t=ts(r)
            if t and t>=cut: rows.append((i,t,r))

grupos={}
for i,t,r in rows: grupos.setdefault(r.get("sessao"),[]).append((i,t,r))

for s,items in grupos.items():
    base=items[0][1]; fim=items[-1][1]
    print("\n"+"="*70)
    print("SESSAO",s,"| batidas",len(items),"|",
          base.strftime("%H:%M:%S"),"->",fim.strftime("%H:%M:%S"),
          "| dur",round((fim-base).total_seconds(),1),"s")
    tip=[(r.get("tipo"),r.get("motivo")) for i,t,r in items]
    print("tipos:",set(tip))
    gaps=[]
    ant=None
    for i,t,r in items:
        if ant:
            d=(t-ant).total_seconds()
            if d>4: gaps.append((round((ant-base).total_seconds(),1),round(d,1),round((t-base).total_seconds(),1)))
        ant=t
    print("BURACOS>4s:", gaps if gaps else "nenhum")
    # scripts/globais
    for i,t,r in items:
        for l in (r.get("linhas") or []):
            if "[scripts]" in l or "[globais]" in l:
                print("  ",t.strftime("%H:%M:%S"),"|",l[:200])
    builds=set()
    for i,t,r in items:
        for l in (r.get("linhas") or []):
            if "[build]" in l: builds.add(l.split("[build]",1)[1].strip())
    for b in builds: print("  BUILD:",b[:700])
    ev=[]
    for i,t,r in items:
        for l in (r.get("linhas") or []):
            if any(k in l for k in ["[click]","[pointerdown]","[tela]","[toque]","[TRAVA]","[erro","[fatal]","[init]","[audio]","[som]"]):
                ev.append((t.strftime("%H:%M:%S"),l))
    print("  ULTIMOS 6 EVENTOS:")
    for t,l in ev[-6:]: print("   ",t,"|",l[:210])
    # ultima linha completa da ultima batida
    print("  ULTIMA BATIDA linhas:", (items[-1][2].get("linhas") or [])[-3:])
