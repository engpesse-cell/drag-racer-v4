import json, datetime, collections
P="/root/arrancada/logs/acessos-2026-11-17.jsonl"
rows=[json.loads(l) for l in open(P,encoding="utf-8") if l.strip()]
def ts(r):
    try: return datetime.datetime.fromisoformat(r["_servidor_quando"])
    except: return None
serv=[ts(r) for r in rows if ts(r)]
last=max(serv); CUT=last-datetime.timedelta(hours=3)

# 1) batidas sem sessao com UA de dono dentro da janela
sd=[r for r in rows if r.get("sessao")=="sem-id"]
print("sem-id total:", len(sd))
owner_sd=[r for r in sd if ("Macintosh" in (r.get("_ua") or "") or "iPhone" in (r.get("_ua") or ""))]
print("sem-id com UA dono:", len(owner_sd))
for r in owner_sd[-5:]:
    print("  ", ts(r).isoformat(), r.get("_ua")[:60], "linhas=", len(r.get("linhas") or []))
print("sem-id na janela:", len([r for r in sd if ts(r) and ts(r)>=CUT]))
for r in [r for r in sd if ts(r) and ts(r)>=CUT][:6]:
    print("   JANELA:", ts(r).isoformat(), r.get("_ua")[:70], "motivo=",r.get("motivo"), "linhas=",len(r.get("linhas") or []))

# 2) build: versoes.json vs o que o navegador reportou
v=json.load(open("/root/arrancada/versoes.json"))
print("\nversoes.json gerado:", v["gerado"], "n_arquivos:", len(v["arquivos"]))
rep=None
for r in rows:
    for l in (r.get("linhas") or []):
        if "[build]" in l:
            rep=json.loads(l[l.index("{"):]); break
    if rep: break
if rep:
    print("reportado no navegador gerado:", rep["gerado"], "n_arquivos:", len(rep["arquivos"]))
    difs=[(k, rep["arquivos"].get(k), v["arquivos"].get(k)) for k in sorted(set(rep["arquivos"])|set(v["arquivos"]))
          if rep["arquivos"].get(k)!=v["arquivos"].get(k)]
    print("DIFERENCAS reportado vs arquivo atual:", difs if difs else "NENHUMA (build identico)")
    print("gerado igual?", rep["gerado"]==v["gerado"])
