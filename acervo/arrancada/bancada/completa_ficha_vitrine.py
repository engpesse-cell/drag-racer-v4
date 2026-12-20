#!/usr/bin/env python3
"""Completa a FICHA da vitrine com número MEDIDO (nada inventado) + rótulo do Corvette.

Fonte dos hp/Nm: os valores que o build anterior já mostrava, calculados das curvas
MEDIDAS em curvas.json (pico de torque e pico de potência por motor). Carro cuja
curva não existe no acervo NÃO recebe número: o card mostra só corte e kg — melhor
um card curto do que um número de catálogo sem lastro.

Uso: python3 completa_ficha_vitrine.py [--dry]
"""
import json
import sys

RAIZ = "/root/arrancada"
DRY = "--dry" in sys.argv

# MEDIDO nas curvas do acervo (pico de torque / pico de potência, calculados pelo
# próprio build anterior em carros.json.bak-8) — nada de catálogo de fabricante.
MEDIDOS = {
    "kohler": (19, 43), "civic": (176, 174), "opala": (207, 312), "vr6": (217, 327),
    "shovel": (67, 112), "ej25": (276, 363), "busa": (252, 190), "ej22b": (276, 363),
}

# Rótulos sem ano (decisão do regente: a malha é C5, a ficha é C6 — não se anuncia ano)
ROTULOS = {
    "corvette": "Chevrolet Corvette Z06",
}


def main():
    d = json.load(open(RAIZ + "/carros.json"))
    vit = d.get("vitrine") or []
    cheios, vazios = [], []
    for v in vit:
        i = v.get("id")
        if i in MEDIDOS and not (v.get("potHp") and v.get("tqNm")):
            hp, nm = MEDIDOS[i]
            v["potHp"], v["tqNm"] = hp, nm
            v["_ficha_fonte"] = "curva medida (curvas.json), pico de potência/torque"
            cheios.append(i)
        elif not (v.get("potHp") and v.get("tqNm")):
            vazios.append(i)
        if i in ROTULOS:
            v["nome"] = ROTULOS[i]
    print("vitrine: %d entradas · %d preenchidas agora (%s)" % (len(vit), len(cheios), ", ".join(cheios)))
    print("sem curva medida, seguem sem hp/Nm: %d (%s)" % (len(vazios), ", ".join(vazios)))

    # rótulo do carro com carro (o rodapé do card lê carros/<id>.js)
    alvo = RAIZ + "/carros/corvette.js"
    txt = open(alvo, encoding="utf-8").read()
    if "Corvette C6 Z06" in txt:
        txt = txt.replace("nome: 'Corvette C6 Z06'", "nome: 'Chevrolet Corvette Z06'")
        if not DRY:
            open(alvo, "w", encoding="utf-8").write(txt)
        print("carros/corvette.js: rótulo 'Corvette C6 Z06' -> 'Chevrolet Corvette Z06'")
    if DRY:
        print("(dry-run)")
        return
    with open(RAIZ + "/carros.json", "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    print("gravado carros.json")


if __name__ == "__main__":
    main()
