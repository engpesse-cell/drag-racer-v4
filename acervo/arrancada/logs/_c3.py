import json, datetime, glob

CET = datetime.timezone(datetime.timedelta(hours=1))
rows=[]
for p in sorted(glob.glob("/root/arrancada/logs/acessos-*.jsonl")):
    with open(p, encoding="utf-8", errors="replace") as f:
        for line in f:
            line=line.strip()
            if not line: continue
            try: d=json.loads(line)
            except Exception: continue
            try: d["_t"]=datetime.datetime.fromisoformat(d["_servidor_quando"])
            except Exception: continue
            rows.append(d)

def j(x):
    if isinstance(x,str):
        try: return json.loads(x)
        except Exception: return x
    return x

targets=["smwk4srkr45mye","smwk6bp5grps64"]
for s in targets:
    v=[d for d in rows if d.get("sessao")==s]
    print("="*70)
    print("SESSAO", s, "batidas:", len(v))
    if not v: continue
    t0=v[0]["_t"]; t1=v[-1]["_t"]
    print("inicio(CET)", t0.astimezone(CET).strftime("%H:%M:%S"), "fim", t1.astimezone(CET).strftime("%H:%M:%S"), "duracao_total_s", round((t1-t0).total_seconds(),1))
    print("UA:", v[0].get("_ua"))
    print("IP:", v[0].get("_ip"), "referer:", v[0].get("_referer"))
    amb=j(v[0].get("ambiente"))
    print("ambiente 1a batida:", json.dumps(amb if isinstance(amb,dict) else {"raw":str(amb)[:400]}, ensure_ascii=False)[:600])
    # gaps
    print("-- gaps > 4s entre batidas do servidor --")
    prev=None; anygap=False
    for d in v:
        if prev is not None:
            gap=(d["_t"]-prev["_t"]).total_seconds()
            ms=int(d.get("ms_desde_abertura") or 0)
            if gap>4:
                anygap=True
                print(f"   BURACO {gap:.1f}s antes da batida em ms={ms} (t={d['_t'].astimezone(CET).strftime('%H:%M:%S')})")
        prev=d
    if not anygap: print("   nenhum (todas <= 4s)")
    # ms cadence
    print("-- ms_desde_abertura:", [d.get("ms_desde_abertura") for d in v])
    # lines of first beat
    print("-- LINHAS (1a batida) --")
    L=j(v[0].get("linhas"))
    if isinstance(L,list):
        for x in L: print("   ", x)
    else:
        print("   ", str(L)[:1500])
    # evolution of linhas across beats: show only lines new in last beat
    lastL=j(v[-1].get("linhas"))
    if isinstance(lastL,list):
        print("-- LINHAS (ultima batida, so as ultimas 12) --")
        for x in lastL[-12:]: print("   ", x)
    print("-- ULTIMOS 5 EVENTOS (filtrados de linhas da ultima batida) --")
    if isinstance(lastL,list):
        evs=[x for x in lastL if any(k in x for k in ["[clique]","[toque]","[tela]","[evento]","[erro]","[erro-js]","[rede]","[acao]","[input]","[audio]","[som]"])]
        for x in evs[-5:]: print("   ", x)
        print("   (total eventos casados:", len(evs), ")")
    print()
