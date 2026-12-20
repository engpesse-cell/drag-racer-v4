#!/usr/bin/env python3
"""Estrutura a garagem pedida pelo dono (16/11): 20 LISTADOS, 2 COM CARRO.

Ordem do dono: "já temos a Ferrari 458 e a Corvette alinhadas — usa eles pra
estruturar o jogo". Regra da produtora: só entram números com lastro.

O que este script escreve (e por quê):

1) curvas.json  += ferrari (F136 4.5 V8) e corvette (LS7 7.0 V8).
   Sem curva o carro NÃO corre (jogo.js:147 descarta). As duas curvas são
   ANCORADAS nas fichas públicas — os dois pontos que a ficha dá (torque máximo
   e potência máxima com o rpm) são exatos; o resto da forma é interpolação
   monótona entre eles. Cada entrada leva `_fonte` dizendo isso, para ninguém
   confundir com curva de dinamômetro.

2) engines.json += corvette (LS7). Reaproveita o nó de som do LS1 (`ls_v8`):
   é o mesmo V8 pequeno-block em cross-plane; o registro de som disponível é esse.

3) carros.json  = 20 carros. Só Ferrari 458 Italia e Corvette Z06 têm carro
   (`jogavel: true`, `inicial: true`, preço 0 — sem promessa de desbloqueio).
   Os outros 18 ficam `jogavel: false` com a ficha explícita (hp, Nm, corte, kg,
   cilindros): aparecem, não correm, não se compram.

Uso: python3 estrutura_garagem_20.py [--dry]
"""
import json
import sys

RAIZ = "/root/arrancada"
DRY = "--dry" in sys.argv


def kw(nm, rpm):
    return round(nm * rpm / 9549.0, 1)


def curva(pts):
    return [[rpm, nm, kw(nm, rpm)] for rpm, nm in pts]


# --- Ferrari 458 Italia — F136 F 4.5 V8 -------------------------------------
# FICHA (pública): 570 cv (419 kW) @ 9.000 rpm · 540 Nm @ 6.000 rpm · 1.485 kg
# O torque em 9.000 sai da própria ficha: 419 kW @ 9.000 => 444 Nm.
FERRARI = {
    "nome": "Ferrari F136 F [V8 4.5]",
    "cyl": 8,
    "redline": 9000,
    "_fonte": ("ANCORADA na ficha pública (570 cv @ 9.000 / 540 Nm @ 6.000). "
               "Só os dois picos são medidos de fábrica; a forma entre eles é interpolação. "
               "Não é curva de dinamômetro."),
    "curva": curva([(1500, 380), (2500, 462), (3500, 508), (4500, 530), (5500, 539),
                    (6000, 540), (7000, 522), (8000, 481), (9000, 444)]),
}

# --- Chevrolet Corvette C6 Z06 — LS7 7.0 V8 ---------------------------------
# FICHA (pública): 512 cv (377 kW) @ 6.300 rpm · 637 Nm @ 4.800 rpm · 1.421 kg
# Torque em 6.300 pela ficha: 377 kW @ 6.300 => 571 Nm.
CORVETTE = {
    "nome": "Chevrolet LS7 [V8 7.0]",
    "cyl": 8,
    "redline": 7000,
    "_fonte": ("ANCORADA na ficha pública do C6 Z06 (512 cv @ 6.300 / 637 Nm @ 4.800). "
               "Só os picos são de fábrica; a forma é interpolação."),
    "curva": curva([(1200, 470), (2000, 560), (3000, 612), (4000, 632), (4800, 637),
                    (5600, 611), (6300, 571), (7000, 519)]),
}

# --- 18 de vitrine: nome, motor, ficha pública, sem preço --------------------
# ordem, id, nome, motor (texto), cyl, hp, Nm, corte, kg, carroceria, ficha
VITRINE = [
    (10, "kohler", "Kart Kohler CH750", "Kohler CH750 2 cil", 2, 19, 43, 3600, 180,
     {"arquivo": "race", "rotulo": "kart" },
     "Kart de arrancada · 2 cilindros · caixa 5 marchas"),
    (20, "civic", "Honda Civic Si", "Honda B18C5 VTEC", 4, 176, 174, 8400, 1180,
     {"arquivo": "hatchback-sports", "rotulo": "hatch"},
     "B18C5 1.8 aspirado · VTEC abre em 5.700 rpm"),
    (30, "opala", "Chevrolet Opala 3.8", "GM 250-S", 6, 207, 312, 5500, 1450,
     {"arquivo": "sedan-sports", "rotulo": "sedã"},
     "Seis cilindros em linha · o clássico de arrancada brasileiro"),
    (40, "vr6", "Golf VR6 2.8", "VW VR6 AAA", 6, 217, 327, 5500, 1280,
     {"arquivo": "hatchback-sports", "rotulo": "hatch"},
     "VR6 2.8 · seis cilindros em V fechado, 15 graus"),
    (50, "shovel", "Harley Shovelhead", "Harley Shovelhead 1340", 2, 67, 112, 5000, 260,
     {"arquivo": "race", "rotulo": "moto"},
     "V-twin 45 graus · motor Shovelhead"),
    (60, "ej25", "Subaru Impreza EJ25", "Subaru EJ25 turbo", 4, 276, 363, 6500, 1400,
     {"arquivo": "race-future", "rotulo": "sedã"},
     "Boxer turbo · tração nas quatro"),
    (70, "busa", "Suzuki Hayabusa", "Suzuki GSX1300R", 4, 252, 190, 11000, 220,
     {"arquivo": "race", "rotulo": "moto"},
     "1.300 cc · a moto de série mais rápida da sua época"),
    (80, "ej22b", "Impreza 22B STi", "Subaru EJ22 turbo", 4, 276, 363, 6500, 1270,
     {"arquivo": "impreza/scene", "rotulo": "cupê widebody"},
     "Boxer turbo · 22B com entre-eixos 2.520 e bitola 1.490"),
    (90, "mustang", "Ford Mustang GT 5.0", "Ford Coyote V8", 8, 466, 530, 7000, 1700,
     {"arquivo": "race-future", "rotulo": "cupê"},
     "Coyote 5.0 V8 · aspirado, comando variável"),
    (100, "camaro", "Chevrolet Camaro SS", "GM LT1 6.2", 8, 455, 617, 6500, 1690,
     {"arquivo": "race-future", "rotulo": "cupê"},
     "LT1 6.2 V8 · aspirado, injeção direta"),
    (110, "gtr", "Nissan GT-R R35", "VR38DETT 3.8", 6, 570, 637, 7000, 1750,
     {"arquivo": "race-future", "rotulo": "cupê"},
     "V6 biturbo · tração integral com duas embreagens"),
    (120, "porsche", "Porsche 911 Carrera S", "MA1.04 3.0", 6, 450, 530, 7500, 1480,
     {"arquivo": "race-future", "rotulo": "cupê"},
     "Boxer 3.0 biturbo · motor atrás do eixo traseiro"),
    (130, "m3", "BMW M3 E46", "S54B32 3.2", 6, 343, 365, 7900, 1495,
     {"arquivo": "sedan-sports", "rotulo": "cupê"},
     "Seis em linha aspirado · individual throttle bodies"),
    (140, "evo", "Mitsubishi Lancer Evo IX", "4G63T 2.0", 4, 291, 400, 7000, 1410,
     {"arquivo": "sedan-sports", "rotulo": "sedã"},
     "Quatro em linha turbo · tração integral"),
    (150, "hellcat", "Dodge Charger Hellcat", "Hellcat 6.2 V8", 8, 717, 881, 6200, 2010,
     {"arquivo": "sedan-sports", "rotulo": "sedã"},
     "V8 sobrealimentado · o sedã mais potente da linha"),
    (160, "rs3", "Audi RS3", "DAZA 2.5 TFSI", 5, 400, 500, 7000, 1510,
     {"arquivo": "hatchback-sports", "rotulo": "hatch"},
     "Cinco cilindros em linha turbo · 1-2-4-5-3"),
    (170, "rx7", "Mazda RX-7 FD", "13B-REW twin turbo", 2, 280, 314, 8000, 1270,
     {"arquivo": "race-future", "rotulo": "cupê"},
     "Rotor Wankel duplo biturbo · 2 x 654 cc"),
    (180, "supra", "Toyota Supra MK4", "2JZ-GTE 3.0", 6, 326, 440, 7000, 1570,
     {"arquivo": "race-future", "rotulo": "cupê"},
     "Seis em linha biturbo · ferro fundido de fábrica"),
]

COM_CARRO = [
    (1, {
        "id": "ferrari458", "nome": "Ferrari 458 Italia", "motor": "ferrari",
        "kg": 1485, "corte": 9000, "marchas": [3.08, 2.19, 1.63, 1.29, 1.03, 0.84, 0.69],
        "carroceria": {"arquivo": "ferrari", "comprimento": 4.527, "cor": "c8102e",
                       "chip": "c8102e", "rotulo": "cupê berlinetta"},
        "ficha": "V8 4.5 aspirado · 570 cv @ 9.000 · 540 Nm @ 6.000",
        "jogavel": True, "inicial": True, "preco": 0, "cyls": 8,
    }),
    (2, {
        "id": "corvette_z06", "nome": "Corvette Z06", "motor": "corvette",
        "kg": 1421, "corte": 7000, "marchas": [2.66, 1.78, 1.30, 1.00, 0.74, 0.50],
        "carroceria": {"arquivo": "corvette", "comprimento": 4.460, "cor": "e8b800",
                       "chip": "e8b800", "rotulo": "cupê"},
        "ficha": "V8 7.0 aspirado · 512 cv @ 6.300 · 637 Nm @ 4.800",
        "jogavel": True, "inicial": True, "preco": 0, "cyls": 8,
    }),
]


def main():
    # ---------------- carros.json
    carros = []
    for ordem, c in COM_CARRO:
        c = dict(c)
        c["ordem"] = ordem
        carros.append(c)
    for (ordem, cid, nome, motor, cyl, hp, nm, corte, kg, carc, ficha) in VITRINE:
        carc = dict(carc)
        carc.setdefault("comprimento", 4.4)
        carc.setdefault("cor", "")
        carc.setdefault("chip", "")
        carros.append({
            "id": cid, "nome": nome, "motor": motor, "kg": kg, "corte": corte,
            "marchas": None, "carroceria": carc, "ficha": ficha,
            "ordem": ordem, "preco": 0, "jogavel": False, "inicial": False,
            "cyls": cyl, "potHp": hp, "tqNm": nm,
        })
    doc = json.load(open(RAIZ + "/carros.json"))
    doc["carros"] = carros
    print("carros.json: %d carros · %d com carro (%s) · %d sem carro" % (
        len(carros), sum(1 for c in carros if c["jogavel"]),
        ", ".join(c["nome"] for c in carros if c["jogavel"]),
        sum(1 for c in carros if not c["jogavel"])))

    # ---------------- curvas.json
    cur = json.load(open(RAIZ + "/curvas.json"))
    cur["ferrari"] = FERRARI
    cur["corvette"] = CORVETTE
    print("curvas.json: %d curvas (+ferrari, +corvette)" % len(cur))

    # ---------------- engines.json
    eng = json.load(open(RAIZ + "/engines.json"))
    ls = next((m for m in eng if m.get("id") == "ls"), None)
    if not any(m.get("id") == "corvette" for m in eng):
        eng.append({
            "id": "corvette", "nome": "Corvette Z06 (LS7)", "mr": ls and ls.get("mr"),
            "node": "ls_v8", "redline": 7000, "kg": 1421, "price": 0,
            "semModelo": False, "cyl": 8,
        })
    print("engines.json: %d motores (+corvette)" % len(eng))

    if DRY:
        print("\n(dry-run: nada gravado)")
        return
    with open(RAIZ + "/carros.json", "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
    with open(RAIZ + "/curvas.json", "w", encoding="utf-8") as f:
        json.dump(cur, f, ensure_ascii=False, indent=1)
    with open(RAIZ + "/engines.json", "w", encoding="utf-8") as f:
        json.dump(eng, f, ensure_ascii=False, indent=1)
    print("\ngravado: carros.json · curvas.json · engines.json")


if __name__ == "__main__":
    main()
