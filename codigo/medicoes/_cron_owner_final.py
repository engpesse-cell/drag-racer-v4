import json, datetime as dt, re
from collections import defaultdict

P = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
recs=[]
with open(P, encoding="utf-8", errors="replace") as f:
    for line in f:
        line=line.strip()
        if line:
            try: recs.append(json.loads(line))
            except Exception: pass

def ts(r):
    try: return dt.datetime.fromisoformat((r.get("_servidor_quando") or "").replace("Z","+00:00"))
    except Exception: return None

sess=defaultdict(list)
for r in recs: sess[r.get("sessao")].append(r)

CORTE = dt.datetime(2026,11,17,14,10,0,tzinfo=dt.timezone.utc)
ALVO = ["smwkr5xzd1uwek","smwku4v7igqfle","smwkuj08uj8lhl","smwkujhm4esyui","smwkujtdooydlf",
        "smwkum6t7x6k5v","smwkumq5v73zrx","smwkun7tv5lw6l","smwkv5jtjwvbvx","smwks7io1hh5p7"]

for s in ALVO:
    rs = sorted(sess[s], key=lambda r: ts(r) or dt.datetime.now(dt.timezone.utc))
    t0,t1 = ts(rs[0]), ts(rs[-1])
    amb = rs[0].get("ambiente") or {}
    print("="*115)
    print(f"### {s}  {t0:%H:%M:%S} -> {t1:%H:%M:%S} UTC ({t0-dt.timedelta(hours=3):%H:%M} -> {t1-dt.timedelta(hours=3):%H:%M} BRT)  dur={(t1-t0).total_seconds():.1f}s  registros={len(rs)}")
    print(f"    tela={amb.get('tela')} dpr={amb.get('dpr')} toque={amb.get('toque')} idioma={amb.get('idioma')} plataforma={amb.get('plataforma')}")
    # batidas (motivo batida) com ms_desde_abertura
    beats=[(ts(r), r.get("ms_desde_abertura"), r.get("tipo"), r.get("motivo")) for r in rs]
    ms=[b for b in beats if b[1] is not None]
    buracos=[]
    for i in range(1,len(ms)):
        d=(ms[i][0]-ms[i-1][0]).total_seconds()
        if d>4: buracos.append((ms[i-1][0], ms[i][0], d, ms[i-1][1], ms[i][1]))
    print(f"    batidas_com_ms={len(ms)}  ms_ini={ms[0][1] if ms else None}  ms_fim={ms[-1][1] if ms else None}")
    print(f"    BURACOS>4s={len(buracos)}")
    big=[b for b in buracos if b[2]>=20]
    print(f"      >=20s: {len(big)}")
    for b in big[:10]:
        print(f"        {b[0]:%H:%M:%S} -> {b[1]:%H:%M:%S}  {b[2]:.1f}s   ms {b[3]} -> {b[4]}")
    if buracos:
        print(f"      maior={max(b[2] for b in buracos):.1f}s  em {max(buracos,key=lambda x:x[2])[0]:%H:%M:%S}")
        print(f"      primeiros 5: " + " | ".join(f"{b[0]:%H:%M:%S}+{b[2]:.1f}s" for b in buracos[:5]))
    # linhas acumuladas: deduplicar
    todas=[]
    for r in rs:
        for l in r.get("linhas") or []:
            if not todas or todas[-1]!=l: todas.append(l)
    uniq=list(dict.fromkeys(todas))
    def pick(tag):
        return [l for l in uniq if f"[{tag}]" in l]
    print(f"    linhas_totais_acum={len(todas)}  unicas={len(uniq)}")
    for l in pick("scripts")[:3]: print("    SCRIPTS:", l[:500])
    for l in pick("globais")[:3]: print("    GLOBAIS:", l[:500])
    for l in pick("build")[:1]: print("    BUILD_REPORTADO:", l[:800])
    errs=[l for l in uniq if re.search(r"\[(erro|error|excecao|exception|unhandled|promise|rejeit)", l)]
    print(f"    ERROS={len(errs)}")
    for l in errs[:4]: print("      ", l[:300])
    ev=[l for l in uniq if re.search(r"\[(pointerdown|pointerup|touchend|click|tela|tecla|keydown)\]", l)]
    print(f"    eventos_ui={len(ev)}  ultimos 5:")
    for l in ev[-5:]: print("      ", l[:330])
    print(f"    ULTIMA LINHA: {uniq[-1][:300]}")
    # ultima batida vs ultimo evento
    print(f"    ultima_batida={t1:%H:%M:%S}  ultimo_evento_ui={ev[-1][:20] if ev else None}")
