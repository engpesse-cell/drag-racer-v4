import json, datetime, re

PATH="/root/arrancada/logs/acessos-2026-11-17.jsonl"
now=datetime.datetime.now(datetime.timezone.utc)
cut=now-datetime.timedelta(hours=3)
def ts(r):
    s=r.get("_servidor_quando"); return datetime.datetime.fromisoformat(s.replace("Z","+00:00")) if s else None

rows=[]
with open(PATH,encoding="utf-8",errors="replace") as f:
    for line in f:
        line=line.strip()
        if not line: continue
        try: r=json.loads(line)
        except Exception: continue
        u=r.get("_ua","")
        if "Macintosh" in u or "iPhone" in u:
            t=ts(r)
            if t and t>=cut: rows.append((t,r))

g={}
for t,r in rows: g.setdefault(r.get("sessao"),[]).append((t,r))

for s,items in g.items():
    print("\n### SESSAO",s,"batidas",len(items),
          items[0][0].strftime("%H:%M:%S"),"->",items[-1][0].strftime("%H:%M:%S"))
    seq=[]
    for t,r in items:
        for l in (r.get("linhas") or []):
            if l not in seq:
                seq.append(l)
    inter=[l for l in seq if any(k in l for k in ["[click]","[pointerdown]","[tela]","[TRAVA]","[promise]","[erro","[log]","[audio]","[som]","[fps]","[estado]"])]
    print(" total linhas unicas:",len(seq))
    print(" ULTIMOS 5 EVENTOS:")
    for l in inter[-5:]: print("   ",l[:200])
    err=[l for l in seq if re.search(r"erro|falhou|Can't find|undefined|404|NaN", l, re.I) and "[globais]" not in l and "[scripts]" not in l]
    print(" ERROS:", len(err))
    for l in err[:6]: print("   !",l[:190])
