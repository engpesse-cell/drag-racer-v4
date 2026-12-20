import json, datetime, glob, re

rows=[]
for p in sorted(glob.glob("/root/arrancada/logs/acessos-*.jsonl")):
    with open(p, encoding="utf-8", errors="replace") as f:
        for line in f:
            line=line.strip()
            if not line: continue
            try: d=json.loads(line)
            except Exception: continue
            rows.append(d)

def j(x):
    if isinstance(x,str):
        try: return json.loads(x)
        except Exception: return x
    return x

for s in ["smwk4srkr45mye","smwk6bp5grps64"]:
    v=[d for d in rows if d.get("sessao")==s]
    print("="*70); print("SESSAO", s)
    for d in v:
        L=j(d.get("linhas"))
        if not isinstance(L,list):
            continue
        print(f"--- batida ms={d.get('ms_desde_abertura')} tem {len(L)} linhas ---")
        for x in L:
            if any(k in x for k in ["[scripts]","[globais]","[build]","[tempo]","[init]","[erro","[aviso]","[3d]","[motor]"]):
                print("   ", x[:400])
        break
    # all beats: count lines + last line of each
    print("--- por batida: n_linhas / ultima linha ---")
    for d in v:
        L=j(d.get("linhas"))
        if isinstance(L,list) and L:
            print(f"   ms={d.get('ms_desde_abertura')} n={len(L)} last={L[-1][:160]}")
        else:
            print(f"   ms={d.get('ms_desde_abertura')} SEM LINHAS ({str(d.get('linhas'))[:40]})")

print()
print("="*70)
print("BUILD reportada pelo navegador vs versoes.json atual")
b=None
for d in rows:
    L=j(d.get("linhas"))
    if isinstance(L,list):
        for x in L:
            if "[build]" in x:
                b=json.loads(x.split("[build]",1)[1].strip())
print("reportado:", json.dumps(b.get("arquivos") if b else None))
cur=json.load(open("/root/arrancada/versoes.json"))
print("gerado reportado:", b.get("gerado"), "| gerado atual:", cur.get("gerado"))
diff=[]
for k in sorted(set(list((b or {}).get("arquivos",{}).keys())+list(cur.get("arquivos",{}).keys()))):
    a=(b or {}).get("arquivos",{}).get(k); c=cur.get("arquivos",{}).get(k)
    if a!=c: diff.append((k,a,c))
print("arquivos divergentes:", diff if diff else "NENHUM — identicos (%d arquivos)"%len(cur["arquivos"]))
