import json, glob, datetime, collections, re

now = datetime.datetime.now(datetime.timezone.utc)
since = now - datetime.timedelta(hours=3)
BRS = datetime.timezone(datetime.timedelta(hours=-3))

def parse(ts):
    try: return datetime.datetime.fromisoformat(ts.replace("Z","+00:00"))
    except Exception: return None

rows=[]
for f in sorted(glob.glob("/root/arrancada/logs/acessos-*.jsonl")):
    with open(f, encoding="utf-8", errors="replace") as fh:
        for ln, line in enumerate(fh,1):
            line=line.strip()
            if not line: continue
            try: d=json.loads(line)
            except Exception: continue
            d["_arq"]=f.split("/")[-1]; d["_ln"]=ln
            rows.append(d)

def ua_of(d):
    return d.get("_ua") or (d.get("ambiente") or {}).get("ua") or ""

sess=collections.defaultdict(list)
for d in rows:
    ua=ua_of(d)
    if "Macintosh" in ua or "iPhone" in ua:
        sess[d.get("sessao","?")].append(d)

sel=[]
for sid, rs in sess.items():
    rs.sort(key=lambda r:(r.get("_servidor_quando") or "", r.get("ms_desde_abertura") or 0))
    t0=parse(rs[0].get("_servidor_quando"))
    if not t0 or t0 < since: continue
    sel.append((t0,sid,rs))
sel.sort()

for t0,sid,rs in sel:
    ua=ua_of(rs[0]); amb=rs[0].get("ambiente") or {}
    tipos=collections.Counter(r.get("tipo") for r in rs)
    # batidas only for gap analysis
    bats=[r for r in rs if r.get("tipo")=="batida" and r.get("motivo")=="batida"]
    ms=[r.get("ms_desde_abertura") for r in bats if r.get("ms_desde_abertura") is not None]
    srv=[parse(r["_servidor_quando"]) for r in bats]
    dur=((srv[-1]-srv[0]).total_seconds()) if len(srv)>1 else 0
    print("="*100)
    print(f"SESSAO {sid}  UA={'MAC' if 'Macintosh' in ua else 'IPH'}")
    print(f"  abriu   : {t0.astimezone(BRS).strftime('%d/%m %H:%M:%S')} BRT  (cliente: {amb.get('quando')})")
    ult = parse(rs[-1]['_servidor_quando'])
    print(f"  ultima  : {ult.astimezone(BRS).strftime('%d/%m %H:%M:%S')} BRT  | duracao {dur:.0f}s")
    print(f"  tipos   : {dict(tipos)} | URL {amb.get('url')} | tela {amb.get('tela')} janela {amb.get('janela')} dpr {amb.get('dpr')} toque {amb.get('toque')}")
    print(f"  ms_desde_abertura: {ms}")
    # gaps
    gaps=[]
    for i in range(1,len(ms)):
        g=(ms[i]-ms[i-1])/1000.0
        if g>4: gaps.append((ms[i-1],ms[i],g))
    print(f"  BURACOS>4s: {[(a,b,round(g,1)) for a,b,g in gaps] if gaps else 'nenhum'}")
    # also server gaps
    sg=[]
    for i in range(1,len(srv)):
        g=(srv[i]-srv[i-1]).total_seconds()
        if g>4: sg.append((round(g,1), srv[i-1].astimezone(BRS).strftime('%H:%M:%S')))
    print(f"  buracos servidor>4s: {sg if sg else 'nenhum'}")
    # unique lines across session
    lin=[]
    for r in rs:
        for l in (r.get("linhas") or []):
            if l not in lin: lin.append(l)
    print("  LINHAS UNICAS (%d):" % len(lin))
    for l in lin[:60]:
        print("    ", l[:300])
