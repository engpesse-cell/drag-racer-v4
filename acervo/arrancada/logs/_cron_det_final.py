import json, datetime, collections

PATH = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
now = datetime.datetime.now(datetime.timezone.utc)
ini = now - datetime.timedelta(hours=3)
def ts(s): return datetime.datetime.fromisoformat(s.replace("Z","+00:00"))

rows=[]
with open(PATH, encoding="utf-8", errors="replace") as f:
    for ln in f:
        ln=ln.strip()
        if ln:
            try: rows.append(json.loads(ln))
            except Exception: pass

def ua_of(d): return d.get("_ua") or (d.get("ambiente") or {}).get("ua") or ""

def is_owner(d):
    amb=d.get("ambiente") or {}
    u=ua_of(d)
    if "Macintosh" not in u and "iPhone" not in u: return False
    if amb.get("plataforma")=="MacIntel" and amb.get("dpr")==2 and amb.get("tela")=="1440x900": return True
    return False

w=[]
for d in rows:
    q=d.get("_servidor_quando")
    if not q: continue
    t=ts(q)
    if t>=ini and is_owner(d): w.append((t,d))

sess=collections.OrderedDict()
for t,d in w: sess.setdefault(d.get("sessao"),[]).append((t,d))

print(f"DONO (MacIntel/1440x900/dpr2/pt-BR): {len(w)} batidas em {len(sess)} sessoes\n")

for s,evs in sess.items():
    evs.sort(key=lambda x:x[0])
    t0,t1=evs[0][0],evs[-1][0]
    amb=evs[-1][1].get("ambiente") or {}
    print("="*70)
    print(f"SESSAO {s}  {t0:%H:%M:%S}->{t1:%H:%M:%S} UTC  dur={(t1-t0).total_seconds():.0f}s  batidas={len(evs)}")
    print(f"  url={amb.get('url')}  janela={amb.get('janela')}")

    # gaps
    gaps=[]
    for i in range(1,len(evs)):
        dt=(evs[i][0]-evs[i-1][0]).total_seconds()
        if dt>4: gaps.append((evs[i-1][0],evs[i][0],dt))
    print(f"  BURACOS>4s: {len(gaps)}")
    for a,b,dt in gaps[:12]:
        print(f"    {dt:6.1f}s  +{(a-t0).total_seconds():5.0f}s -> +{(b-t0).total_seconds():5.0f}s  ({b:%H:%M:%S})")

    # unique scripts + globais (first occurrence)
    sc=None; gl=[]
    buildrep=None; rel=[];
    for t,d in evs:
        for ln in (d.get("linhas") or []):
            if "[scripts]" in ln and sc is None: sc=ln
            if "[globais]" in ln:
                g=ln.split("]",1)[-1].strip()
                if g not in gl: gl.append(g)
            if "[build]" in ln and buildrep is None: buildrep=ln
            if "[erro]" in ln or "[fatal]" in ln or "erro" in ln.lower() and "[tela]" not in ln:
                if ln not in rel: rel.append(ln)
    print(f"  SCRIPTS: {sc}")
    print(f"  GLOBAIS distintas: {gl}")
    if rel[:6]:
        print(f"  ERROS: {rel[:6]}")
    print(f"  BUILD reportado: {buildrep[:200] if buildrep else 'ausente'}")

    # events timeline dedup
    ev=[]
    for t,d in evs:
        for ln in (d.get("linhas") or []):
            if any(k in ln for k in ("[pointerdown]","[click]","[touchend]","[tela]","[erro]","[boot","[fatal]","[tempo]")):
                if not ev or ev[-1][1]!=ln: ev.append((t,ln))
    print(f"  EVENTOS (n={len(ev)}), ultimos 5:")
    for t,ln in ev[-5:]:
        print(f"    +{(t-t0).total_seconds():5.0f}s {ln[:190]}")
    print(f"  PRIMEIROS 3:")
    for t,ln in ev[:3]:
        print(f"    +{(t-t0).total_seconds():5.0f}s {ln[:190]}")
    print()
