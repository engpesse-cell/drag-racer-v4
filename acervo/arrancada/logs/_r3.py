import json, glob, datetime, collections

now = datetime.datetime.now(datetime.timezone.utc)
since = now - datetime.timedelta(hours=3)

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

alvo=["smwla0mq45wln6","smwlcpjppalmsj","smwlcpo8dtq09y","smwldt0gvluc58","smwlf1nxmnjjrs"]

for sid in alvo:
    rs=[d for d in rows if d.get("sessao")==sid]
    rs.sort(key=lambda r:(r.get("_servidor_quando") or "", r.get("ms_desde_abertura") or 0))
    print("="*90)
    print("SESSAO", sid, "| registros:", len(rs))
    for d in rs:
        amb=d.get("ambiente") or {}
        print("-"*80)
        print(" tipo:", d.get("tipo"), "| motivo:", d.get("motivo"),
              "| ms_abertura:", d.get("ms_desde_abertura"), "| enviados:", d.get("enviados"),
              "| srv:", d.get("_servidor_quando"), "| cliente_quando:", amb.get("quando"))
        print(" url:", amb.get("url"), "| tela:", amb.get("tela"), "| janela:", amb.get("janela"),
              "| dpr:", amb.get("dpr"), "| toque:", amb.get("toque"), "| ip:", d.get("_ip"))
        print(" ua:", (d.get("_ua") or "")[:110])
        linhas = d.get("linhas") or []
        if linhas:
            print(" linhas (%d):" % len(linhas))
            for l in linhas: print("   ", l[:400])
