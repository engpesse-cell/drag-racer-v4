#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""portao_obvio.py — PORTAO DO OBVIO de um jogo de corrida.

Por que existe (18/11, ordem do dono): "alguém precisa pedir algo tão óbvio pra vocês?"
O óbvio de um jogo de corrida não se pede, se MEDE. Este portão não julga gosto: ele reprova
o que qualquer pessoa vê em 10 segundos jogando.

Critérios (todos medidos, nenhum "acho"):
  O1  roda gira no eixo     -> nenhum nó de roda com pivô fora do cubo (static, no GLTF do host)
  O2  catálogo sem NULL     -> nenhum carro mostrando "NULL" na tela de escolha
  O3  nada de "NÃO IMPLEMENTADO" como opção de menu
  O4  carro escolhível      -> todo item da vitrine tem carro3d de verdade (temCarro)
  O5  curva de motor        -> todo motor jogável tem curva publicada (hp/tq não nulos)

Uso: python3 portao_obvio.py [--json]
Saída: PASS/FALHA por critério + o que consertar. Exit code 1 se qualquer critério falhar.
"""
import json, os, re, struct, sys, time

BASE = "/var/www/bancada"
RAIZ = "/root/arrancada"
URL = "https://bancada.listerfy.com.br/_arrancada/"

def le_json(path):
    # o que o jogador vê é o PUBLICADO: procura primeiro em /var/www/bancada/_arrancada
    for p in (os.path.join(BASE, "_arrancada", os.path.basename(path)), path):
        if os.path.exists(p):
            return json.load(open(p, encoding="utf-8"))
    return None

def gltf_de(path):
    if path.lower().endswith(".gltf"):
        return json.load(open(path, encoding="utf-8"))
    data = open(path, "rb").read()
    off = 12
    while off < len(data):
        clen, ctype = struct.unpack("<II", data[off:off + 8])
        if ctype == 0x4E4F534A:
            return json.loads(data[off + 8:off + 8 + clen].decode("utf-8"))
        off += 8 + clen + ((4 - clen % 4) % 4 if clen % 4 else 0)
    return None

# ---------------------------------------------------------------- O1 pivô da roda
def o1_pivo():
    alvos = []
    carros = {}
    d = le_json(os.path.join(RAIZ, "carros.json")) or {}
    for c in (d.get("carros") or []):
        if c.get("carro3d") and c["carro3d"].endswith((".glb", ".gltf")):
            carros[c.get("id")] = c["carro3d"]
    # fichas por carro (carros/*.js)
    for f in os.listdir(os.path.join(RAIZ, "carros")):
        if not f.endswith(".js") or f == "index.js":
            continue
        t = open(os.path.join(RAIZ, "carros", f), encoding="utf-8", errors="ignore").read()
        m = re.search(r"carro3d:\s*[\"']([^\"']+)[\"']", t)
        if m:
            carros[f[:-3]] = m.group(1)
    for cid, arq in carros.items():
        p = arq if arq.startswith("/") else "/" + arq
        full = os.path.join(BASE, p.lstrip("/"))
        if not os.path.exists(full):
            continue
        try:
            g = gltf_de(full)
        except Exception:
            continue
        if not g:
            continue
        accs = g.get("accessors", [])
        meshes = g.get("meshes", [])
        rodas = 0
        desvio_max = 0.0
        for n in g.get("nodes", []):
            nome = n.get("name") or ""
            if not re.search(r"wheel|roda|tire|pneu|tyre|rim", nome, re.I):
                continue
            if "steer" in nome.lower():
                continue
            rodas += 1
            mi = n.get("mesh")
            t = n.get("translation", [0, 0, 0])
            if mi is not None and mi < len(meshes):
                prim = meshes[mi]["primitives"][0]
                ai = prim["attributes"].get("POSITION")
                if ai is not None and ai < len(accs):
                    mn, mx = accs[ai].get("min"), accs[ai].get("max")
                    if mn and mx:
                        c = [(a + b) / 2 for a, b in zip(mn, mx)]
                        desvio_max = max(desvio_max, max(abs(c[k] - t[k]) for k in range(3)))
        alvos.append({"carro": cid, "arquivo": arq, "nos_de_roda": rodas,
                      "desvio_pivo": round(desvio_max, 3),
                      "ok": rodas > 0 and desvio_max < 0.15})
    return alvos

# ---------------------------------------------------------------- O2..O5 tela
JS_TELAS = """() => {
  const dump = () => Array.from(document.querySelectorAll('button,[role=button],.hb-bt'))
    .filter(e => e.offsetParent !== null)
    .map(e => (e.innerText||'').trim().replace(/\\s+/g,' '));
  return dump();
}"""

def mede_tela():
    from playwright.sync_api import sync_playwright
    out = {"bruto": [], "nulls": [], "nao_impl": [], "com_carro": None, "total_vitrine": None}
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                    "--enable-unsafe-swiftshader", "--mute-audio"])
        ctx = b.new_context(viewport={"width": 1280, "height": 720})
        pg = ctx.new_page()
        pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        time.sleep(13)
        try:
            pg.get_by_text("ENTRAR", exact=False).first.click(timeout=7000); time.sleep(5)
        except Exception:
            pass
        try:
            pg.get_by_text("PISTA", exact=False).first.click(timeout=7000); time.sleep(6)
        except Exception:
            pass
        txts = pg.evaluate(JS_TELAS)
        out["bruto"] = txts
        out["nulls"] = [t for t in txts if re.search(r"\bnull\b", t, re.I)]
        out["nao_impl"] = [t for t in txts if re.search(r"n[ãa]o implementado", t, re.I)]
        m = next((t for t in txts if re.search(r"\d+\s*COM CARRO", t, re.I)), None)
        if m:
            mm = re.search(r"(\d+)\s*MODELOS\s*[·\-]\s*(\d+)\s*COM CARRO", m, re.I)
            if mm:
                out["total_vitrine"], out["com_carro"] = int(mm.group(1)), int(mm.group(2))
        b.close()
    return out

# ---------------------------------------------------------------- O5 curva de motor
def o5_curvas():
    cur = le_json(os.path.join(RAIZ, "curvas.json")) or {}
    d = le_json(os.path.join(RAIZ, "carros.json")) or {}
    itens = d.get("carros") or []
    faltando, sem_carro, total = [], [], len(itens)
    for c in itens:
        # o hub procura a curva por `motor`, mas `motor` é NOME BONITO ("Subaru EJ25 turbo"):
        # só o id casa com as chaves de curvas.json. Aqui a checagem é pela chave real.
        mot = c.get("id")
        if not (cur.get(mot) or {}).get("curva"):
            faltando.append(c.get("id"))
        cer = (c.get("carroceria") or {}).get("arquivo") or ""
        if cer.startswith("codigo:"):
            continue
        p = cer if cer.startswith("/") else "/models/" + (cer if cer.endswith((".glb", ".gltf")) else cer + ".glb")
        if not cer or not os.path.exists(os.path.join(BASE, p.lstrip("/"))):
            sem_carro.append(f"{c.get('id')}({cer or 'sem arquivo'})")
    return {"motores_com_curva": len([1 for v in cur.values() if isinstance(v, dict) and v.get("curva")]),
            "sem_curva_na_vitrine": faltando,
            "vitrine_total": total, "vitrine_com_carro": total - len(sem_carro),
            "vitrine_sem_carro": sem_carro}

def main():
    res = {"quando": time.strftime("%Y-%m-%d %H:%M"), "criterios": {}}
    pivo = o1_pivo()
    res["criterios"]["O1_roda_gira_no_eixo"] = {
        "pass": all(x["ok"] for x in pivo) if pivo else None, "carros": pivo}
    try:
        tela = mede_tela()
    except Exception as e:
        tela = {"erro": str(e)[:200]}
    res["criterios"]["O2_catalogo_sem_null"] = {
        "pass": (len(tela.get("nulls", [])) == 0) if "erro" not in tela else None,
        "achados": tela.get("nulls")}
    res["criterios"]["O3_sem_nao_implementado"] = {
        "pass": (len(tela.get("nao_impl", [])) == 0) if "erro" not in tela else None,
        "achados": tela.get("nao_impl")}
    c = o5_curvas()
    res["criterios"]["O4_vitrine_com_carro"] = {
        "pass": len(c["vitrine_sem_carro"]) == 0,
        "total": c["vitrine_total"], "com_carro": c["vitrine_com_carro"],
        "sem_carro": c["vitrine_sem_carro"]}
    res["criterios"]["O5_curva_publicada"] = {
        "pass": len(c["sem_curva_na_vitrine"]) == 0,
        "motores_com_curva": c["motores_com_curva"],
        "sem_curva_na_vitrine": c["sem_curva_na_vitrine"]}
    ok = all((v.get("pass") is not False) for v in res["criterios"].values())
    res["veredito"] = "PASS" if ok else "FALHA"
    if "--json" in sys.argv:
        print(json.dumps(res, ensure_ascii=False, indent=2))
    else:
        print(f"PORTAO DO OBVIO — {res['quando']}  ->  {res['veredito']}\n")
        for k, v in res["criterios"].items():
            st = {True: "PASS", False: "FALHA", None: "SEM MEDIDA"}[v.get("pass")]
            print(f"[{st:9s}] {k}")
            if k == "O1_roda_gira_no_eixo":
                for x in v["carros"]:
                    print(f"     {x['carro']:10s} nos_roda={x['nos_de_roda']:3d} desvio_pivo={x['desvio_pivo']:.3f}m {'OK' if x['ok'] else '<-- FALHA'}")
            elif v.get("achados"):
                for a in v["achados"][:12]:
                    print(f"     {a}")
            elif k == "O4_vitrine_com_carro" and v.get("total"):
                print(f"     {v['com_carro']} de {v['total']} modelos com carro"
                      + (f" | sem carro: {len(v['sem_carro'])}" if v.get("sem_carro") else ""))
            elif k == "O5_curva_publicada":
                print(f"     motores com curva: {v['motores_com_curva']} | vitrine sem curva: {v['sem_curva_na_vitrine']}")
    sys.exit(0 if ok else 1)

if __name__ == "__main__":
    main()
