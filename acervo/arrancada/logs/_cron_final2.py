import json, datetime
PATH="/root/arrancada/logs/acessos-2026-11-17.jsonl"
now=datetime.datetime.now(datetime.timezone.utc); cut=now-datetime.timedelta(hours=3)
rows=[]
for ln in open(PATH):
    ln=ln.strip()
    if not ln: continue
    try: rows.append(json.loads(ln))
    except: pass
def ua_of(d):
    a=(d.get("ambiente") or {}).get("ua")
    return a if a else (d.get("_ua") or "")
def ts(d):
    return datetime.datetime.fromisoformat(d["_servidor_quando"])

sess={}
for d in rows:
    s=ua_of(d)
    if not ("Macintosh" in s or "iPhone" in s): continue
    sid=d.get("sessao")
    if sid in (None,"sem-id",""): continue
    e=sess.setdefault(sid,{"ua":s,"evs":[]}); e["evs"].append(d)
    if "Macintosh" in s or "iPhone" in s: e["ua"]=s

items=[]
for sid,v in sess.items():
    evs=sorted(v["evs"], key=ts)
    if ts(evs[-1])<cut: continue
    items.append((ts(evs[0]),sid,v["ua"],evs))
items.sort()
print("SESSOES DONO NA JANELA:",len(items))
print()
# THREE defined anywhere?
three=[]
for sid,v in sess.items():
    for e in v["evs"]:
        for L in e.get("linhas") or []:
            if "[globais]" in L and "THREE=undefined" not in L: three.append((sid,L))
print("LINHAS [globais] COM THREE DEFINIDO:",len(three), three[:3])
print()

def brl(t): return (t-datetime.timedelta(hours=3)).strftime("%H:%M:%S")
for first,sid,ua,evs in items:
    last=ts(evs[-1]); dev="iPhone" if "iPhone" in ua else "Mac"
    amb=next((e["ambiente"] for e in evs if e.get("ambiente")),{})
    ms=[e.get("ms_desde_abertura") for e in evs if isinstance(e.get("ms_desde_abertura"),int)]
    # start of tab = first beat time - ms_desde_abertura
    abertura=None
    if ms:
        abertura=first-datetime.timedelta(milliseconds=min(ms))
    dur=(last-abertura).total_seconds() if abertura else 0
    print(f"### {sid} | {dev} {amb.get('tela')} jan={amb.get('janela')} | abriu {brl(abertura) if abertura else brl(first)} BRT | ultima batida {brl(last)} | dur {dur:.0f}s | {len(evs)} batidas")
    # holes
    holes=[]; prev=None; pe=None
    for e in evs:
        t=ts(e)
        if prev and (t-prev).total_seconds()>4:
            holes.append(((t-prev).total_seconds(), pe.get("ms_desde_abertura"), e.get("ms_desde_abertura"), t))
        prev=t; pe=e
    if holes:
        print("   buracos:", "; ".join(f"{d:.0f}s @ t+{(b or 0)/1000:.0f}s→t+{(c or 0)/1000:.0f}s" for d,b,c,t in holes))
    # final lines: pick last beat with lines, dedupe, drop [init]/[tempo]/[globais]/[scripts]/[build]
    pool=[]
    for e in evs:
        for L in e.get("linhas") or []:
            pool.append((e.get("ms_desde_abertura"),L))
    seen=[]; 
    for m,L in reversed(pool):
        k=L.split("] ",1)[-1][:60]
        if not any(k==x[1] for x in seen): seen.append((m,L,k))
        if len(seen)>=12: break
    ult=[(m,L) for m,L,k in reversed(seen)]
    for m,L in ult:
        if any(z in L for z in ["[init]","[tempo]","[globais]","[scripts]","[build]"]): continue
        print(f"   t+{(m or 0)/1000:.0f}s  {L[:130]}")
    print()
