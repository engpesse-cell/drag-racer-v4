import json, datetime, re, collections, hashlib, os

PATH="/root/arrancada/logs/acessos-2026-11-17.jsonl"
now=datetime.datetime.now(datetime.timezone.utc)
ini=now-datetime.timedelta(hours=3)

def ts(s): return datetime.datetime.fromisoformat(s.replace("Z","+00:00"))
rows=[]
with open(PATH,encoding="utf-8",errors="replace") as f:
    for ln in f:
        ln=ln.strip()
        if ln:
            try: rows.append(json.loads(ln))
            except Exception: pass

def amb_of(d): return d.get("ambiente") or {}
def ua_of(d): return d.get("_ua") or amb_of(d).get("ua") or ""
def is_owner(d):
    a=amb_of(d); u=ua_of(d)
    return ("Macintosh" in u or "iPhone" in u) and a.get("plataforma")=="MacIntel" and a.get("dpr")==2 and a.get("tela")=="1440x900"

w=[(ts(d["_servidor_quando"]),d) for d in rows if d.get("_servidor_quando") and ts(d["_servidor_quando"])>=ini and is_owner(d)]
sess=collections.OrderedDict()
for t,d in w: sess.setdefault(d["sessao"],[]).append((t,d))
order=list(sess.keys())

print(f"AGORA {now:%H:%M:%S}Z | janela desde {ini:%H:%M:%S}Z | sessoes do dono: {len(order)}\n")
for i,s in enumerate(order):
    evs=sorted(sess[s],key=lambda x:x[0])
    t0,t1=evs[0][0],evs[-1][0]; a=amb_of(evs[-1][1])
    dur=(t1-t0).total_seconds()
    print("="*72)
    print(f"[{i+1}] {s}  {t0:%H:%M:%S}->{t1:%H:%M:%S}Z  dur={dur:.0f}s  batidas={len(evs)}  janela={a.get('janela')}")
    gaps=[((evs[k][0]-evs[k-1][0]).total_seconds(),evs[k-1][0],evs[k][0]) for k in range(1,len(evs))]
    g4=[g for g in gaps if g[0]>4]
    print(f"  buracos>4s: {len(g4)} | maior={max([g[0] for g in g4],default=0):.1f}s")
    for dd,x,y in sorted(g4,key=lambda z:-z[0])[:5]:
        print(f"     {dd:6.1f}s  {x:%H:%M:%S}->{y:%H:%M:%S}  (+{(x-t0).total_seconds():.0f}s)")

    # scripts / globais / build (first sight)
    sc=gl=bd=None; first_t=None
    for t,d in evs:
        for ln in (d.get("linhas") or []):
            if "[scripts]" in ln and sc is None: sc=(t,ln)
            if "[globais]" in ln and gl is None: gl=(t,ln)
            if "[build]" in ln and bd is None: bd=(t,ln)
    print(f"  scripts: {sc[1] if sc else 'AUSENTE'}")
    print(f"  globais: {gl[1] if gl else 'AUSENTE'}")
    # main thread silence
    mts=0
    for t,d in evs:
        for ln in (d.get("linhas") or []):
            m=re.match(r"\+(\d+)ms",ln)
            if m: mts=max(mts,int(m.group(1)))
    msfim=evs[-1][1].get("ms_desde_abertura") or 0
    print(f"  ultima linha do browser: +{mts}ms | relogio do worker no fim: +{msfim}ms "
          f"| silencio da thread principal: {(msfim-mts)/1000:.0f}s")
    # events
    ev=[]
    for t,d in evs:
        for ln in (d.get("linhas") or []):
            if any(k in ln for k in ("[pointerdown]","[click]","[touchend]","[tela]","[erro]","[tempo]","[promise]")):
                if not ev or ev[-1][1]!=ln: ev.append((t,ln))
    print(f"  ultimos eventos antes de acabar:")
    for t,ln in ev[-5:]: print(f"    {t:%H:%M:%S} {ln[:170]}")
    errs=[ln for t,ln in ev if "[erro]" in ln or "[promise]" in ln]
    if errs: print(f"  erros: {errs[:3]}")
    # how it ended
    if i+1<len(order):
        nxt=sorted(sess[order[i+1]],key=lambda x:x[0])[0][0]
        print(f"  TERMINOU -> proxima sessao {order[i+1]} em {nxt:%H:%M:%S} ({int((nxt-t1).total_seconds())}s depois)")
    else:
        print(f"  ULTIMA sessao da janela; ultima batida {t1:%H:%M:%S} = {int((now-t1).total_seconds())}s atras")

# build compare
print("\n"+"="*72)
ver=json.load(open("/var/www/bancada/versoes.json"))
print(f"versoes.json SERVIDO: gerado={ver['gerado']}")
print(f"{'arquivo':22} {'declarado':10} {'md5 real':10} ok?")
diff=[]
for k,v in ver["arquivos"].items():
    p=os.path.join("/var/www/bancada",k)
    real=hashlib.md5(open(p,'rb').read()).hexdigest()[:8] if os.path.exists(p) else "AUSENTE"
    ok = "OK" if real==v else "DIVERGE"
    if real!=v: diff.append(k)
    print(f"{k:22} {v:10} {real:10} {ok}   ({datetime.datetime.fromtimestamp(os.path.getmtime(p)):%d/%m %H:%M})" if os.path.exists(p) else f"{k:22} {v:10} {real}")
print(f"\narquivos servidos que divergem do declarado: {diff}")
