import json, datetime, re, collections
PATH="/root/arrancada/logs/acessos-2026-11-17.jsonl"
def ts(s): return datetime.datetime.fromisoformat(s.replace("Z","+00:00"))
rows=[]
with open(PATH, encoding="utf-8", errors="replace") as f:
    for ln in f:
        ln=ln.strip()
        if ln:
            try: rows.append(json.loads(ln))
            except Exception: pass
e=[d for d in rows if d.get("sessao")=="smwkr5xzd1uwek"]
e.sort(key=lambda d: d["_servidor_quando"])
print(f"batidas={len(e)}  primeira={e[0]['_servidor_quando']}  ultima={e[-1]['_servidor_quando']}")
print(f"ms_desde_abertura: ini={e[0].get('ms_desde_abertura')} fim={e[-1].get('ms_desde_abertura')}")
print("\nbatida | quando(UTC) | ms_desde_abertura | max_ts_interno_linhas | n_linhas | rede")
for d in e:
    lins=d.get("linhas") or []
    mts=0
    for L in lins:
        m=re.match(r"\+(\d+)ms", L)
        if m: mts=max(mts,int(m.group(1)))
    q=d["_servidor_quando"][11:19]
    ms=d.get("ms_desde_abertura") or 0
    flag=""
    if mts < ms - 60000: flag="  <<< RELOAD/CLOCK RESET"
    print(f"{q} | {ms:>9} | {mts:>7} | {len(lins):>4} | {flag}")
