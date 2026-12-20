import json, datetime

PATH = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)

def ts(r):
    s = r.get("_servidor_quando")
    return datetime.datetime.fromisoformat(s.replace("Z","+00:00")) if s else None

rows = []
with open(PATH, encoding="utf-8", errors="replace") as f:
    for i, line in enumerate(f, 1):
        line=line.strip()
        if not line: continue
        try: r=json.loads(line)
        except Exception: continue
        u=r.get("_ua","")
        if ("Macintosh" in u or "iPhone" in u):
            t=ts(r)
            if t and t>=cut: rows.append((i,t,r))

# agrupar por sessao preservando ordem
grupos={}
for i,t,r in rows:
    grupos.setdefault(r.get("sessao"),[]).append((i,t,r))

for s,items in grupos.items():
    print("="*78)
    print("SESSAO:",s,"| batidas:",len(items))
    print("UA:", items[0][2].get("_ua",""))
    amb = items[0][2].get("ambiente") or {}
    print("AMBIENTE:", json.dumps(amb, ensure_ascii=False)[:400])
    for i,t,r in items:
        print("  linha",i,"|",t.strftime("%H:%M:%S.%f")[:-3],
              "| tipo=",r.get("tipo"),"| motivo=",r.get("motivo"),
              "| ms=",r.get("ms_desde_abertura"),"| enviados=",r.get("enviados"),
              "| ua_amb=", (r.get("ambiente") or {}).get("ua","")[:30],
              "| tela=", (r.get("ambiente") or {}).get("tela",""),
              "| url=", (r.get("ambiente") or {}).get("url",""))
    # buracos
    print("  -- BURACOS >4s --")
    ant=None
    for i,t,r in items:
        if ant:
            d=(t-ant).total_seconds()
            if d>4:
                base=items[0][1]
                print("   buraco",round(d,2),"s | inicio_em +",round((ant-base).total_seconds(),1),"s | retomou_em +",round((t-base).total_seconds(),1),"s")
        ant=t
    # scripts/globais/eventos
    sl=[l for i,t,r in items for l in (r.get("linhas") or []) if "[scripts]" in l]
    gl=[l for i,t,r in items for l in (r.get("linhas") or []) if "[globais]" in l]
    print("  SCRIPTS:", sl[0] if sl else "(nenhum)")
    print("  GLOBAIS:", gl[0] if gl else "(nenhum)")
    # eventos
    eventos=[]
    for i,t,r in items:
        for l in (r.get("linhas") or []):
            if any(k in l for k in ["[click]","[pointerdown]","[tela]","[toque]","[TRAVA]","[erro]","[erro-js]","[build]","[init]","[fatal]"]):
                eventos.append((t.strftime("%H:%M:%S"), l))
    print("  -- ULTIMOS 8 EVENTOS --")
    for t,l in eventos[-8:]:
        print("   ",t,"|",l[:230])
    builds=[l for i,t,r in items for l in (r.get("linhas") or []) if "[build]" in l]
    print("  BUILD REPORTADO:", builds[0][:600] if builds else "(nenhum)")
