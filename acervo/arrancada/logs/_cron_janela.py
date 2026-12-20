import json, re

P = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
rows = []
with open(P, encoding="utf-8", errors="replace") as f:
    for ln in f:
        ln = ln.strip()
        if not ln: continue
        try: d = json.loads(ln)
        except Exception: continue
        rows.append(d)

def ms_de(L):
    m = re.match(r"\+(\d+)ms", L)
    return int(m.group(1)) if m else -1

for sess in ("smwkh4hwv9n8pe", "smwkh31lwk600u", "smwkieeefjcc1m"):
    rs = [r for r in rows if r.get("sessao") == sess]
    rs.sort(key=lambda r: r.get("ms_desde_abertura") or 0)
    print("\n=== %s : janela de linhas por batida (n=%d) ===" % (sess, len(rs)))
    prev = None
    for r in rs:
        L = r.get("linhas") or []
        if not L:
            print("  +%ss enviados=%s linhas=0" % (r.get("ms_desde_abertura"), r.get("enviados")))
            continue
        chave = (len(L), ms_de(L[0]), ms_de(L[-1]))
        if chave != prev:
            print("  +%7sms enviados=%3s linhas=%2d  primeira=%6sms  ultima=%6sms  [%s]" % (
                r.get("ms_desde_abertura"), r.get("enviados"), len(L),
                ms_de(L[0]), ms_de(L[-1]), L[-1][:80].replace("\n", " ")))
            prev = chave
