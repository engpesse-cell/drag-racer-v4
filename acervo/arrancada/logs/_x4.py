import json, collections
from datetime import datetime, timezone

P = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
recs = [json.loads(l) for l in open(P, encoding="utf-8") if l.strip()]
def ts(r): return datetime.fromisoformat(r["_servidor_quando"])

# 1) qual index.html tem md5 a4740db7?
print("== grep de TRAVA / erro em TODO o log ==")
cnt = collections.Counter()
for r in recs:
    for ln in (r.get("linhas") or []):
        if any(k in ln for k in ("[TRAVA]", "[erro]", "[promise]", "[console.error]", "[console.warn]", "[rede]")):
            cnt[ln.split("] ",1)[0].split(" ",1)[-1] + " :: " + ln.split("] ",1)[-1][:90]] += 1
for k,v in cnt.most_common(15):
    print(f"{v:5d}  {k}")

print("\n== sessoes: quantas telas VER EM 3D / onde pararam ==")
ses = collections.defaultdict(list)
for r in recs:
    ses[r.get("sessao")].append(r)
for sid, rs in sorted(ses.items(), key=lambda kv: ts(kv[1][0])):
    rs.sort(key=ts)
    ua = "DONO" if ("Macintosh" in rs[0].get("_ua","") or "iPhone" in rs[0].get("_ua","")) else "headless"
    linhas = [ln for r in rs for ln in (r.get("linhas") or [])]
    cliques3d = sum(1 for l in linhas if "VER EM 3D" in l and "[click]" in l)
    pdown3d = sum(1 for l in linhas if "VER EM 3D" in l and "[pointerdown]" in l)
    travas = [l for l in linhas if "[TRAVA]" in l]
    last = linhas[-1] if linhas else "(vazio)"
    print(f"{ts(rs[0]).strftime('%H:%M:%S')}->{ts(rs[-1]).strftime('%H:%M:%S')} {sid[:14]:14s} {ua:8s} regs={len(rs):4d} 3D_pdown={pdown3d} 3D_click={cliques3d} TRAVA={len(travas)} ult={last[:70]}")
