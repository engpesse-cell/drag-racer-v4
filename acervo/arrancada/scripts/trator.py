#!/usr/bin/env python3
"""trator.py — TRATOR DE VERIFICAÇÃO (ordem do dono, 17/11).

Por que existe: o despacho normal dá UM turno ao cargo e ele para. Não havia laço —
o vigia me avisava, mas avisar não faz o cargo voltar. Ordem do dono: "todo mundo
precisa estar sempre em looping de verificação se a solução foi alcançada, esperando
o funcionou". O "funcionou" pode ser do TESTADOR.

O que este script faz, por rodada:
  1. roda o portão (portao_mede.py) — número, não opinião
  2. lê o veredito: PASS/FALHA por critério
  3. monta o PLANO: quem está impedindo cada critério, qual número falta, e o recado pronto
  4. respeita cooldown: não re-despacha o mesmo cargo antes de COOLDOWN_MIN
  5. se os 5 critérios passarem -> estado FECHADO e recado de FUNCIONOU

Quem executa o plano é o job de cron `TRATOR-verificacao` (despacha por bot-chat).
Saída: texto legível, ou JSON com --json. Estado em conhecimento/portao/.
"""
import json
import os
import subprocess
import sys
import time
from datetime import datetime, timezone

BASE = "/root/arrancada"
PORTAO = os.path.join(BASE, "conhecimento", "portao", "estado.json")
ESTADO = os.path.join(BASE, "conhecimento", "portao", "trator.json")
COOLDOWN_MIN = 25
VALIDADE_MEDIDA_MIN = 12   # se a última medição é mais velha que isso, mede de novo

# Teto de concorrência: medido em 17/11 — 5 cargos despachados juntos abriram 31
# navegadores headless e 3,8 GB de RSS numa máquina de 8 GB (swap 4,4 GB, turnos de
# 12 min). Dois por rodada é o que cabe: o resto entra na rodada seguinte pelo cooldown.
MAX_POR_RODADA = 2
# ordem de prioridade: o que o dono VÊ vem antes; o testador mede por último
PRIORIDADE = ["painel", "lente", "motor", "palco", "caixa", "audio", "oraculo", "testador"]
ATRASO_MIN = 6            # escalona o segundo despacho para não somar carga

# critério -> (perfil que destrava, o que ele precisa entregar)
DONO = {
    "C1_boot3d": ("motor", "boot do 3D <= 8 s no perfil fraco, 3 execuções seguidas"),
    "C2_carro_quadro": ("lente", "carro >= 5% do quadro na garagem e na corrida (o estado "
                                 "'exposicao' precisa entrar; hoje __expo3d vem null)"),
    "C3_aba_viva": ("painel", "nenhum botão morto depois do 3D: 'VOLTAR' estoura 10 s de timeout "
                              "com o renderer rodando"),
    "C4_telas_conteudo": ("painel", "garagem abre COM conteúdo sem o 3D montado — hoje fica "
                                    "display:none com 0 cards até o 3D subir"),
    "C5_log_sem_buraco": ("oraculo", "batidas do log sem buraco durante o fluxo inteiro"),
}

REGRA = (
    "\n\n**REGRA DA MESA (ordem do dono, 17/11):** seu turno **não termina ao entregar**. "
    "Ele só termina quando o **testador** medir e dizer **FUNCIONOU**. Se não atingiu: "
    "execute a próxima ação concreta **agora**, meça de novo, e devolva em 1 linha o número "
    "que ficou + o que falta. Não anuncie próximo passo — execute."
)


def idade_min(iso):
    try:
        t = datetime.fromisoformat(iso)
        if t.tzinfo is None:
            t = t.replace(tzinfo=timezone.utc)
        return (datetime.now(timezone.utc) - t).total_seconds() / 60.0
    except Exception:
        return 1e9


def rodada_valida():
    try:
        d = json.load(open(PORTAO))
        r = d["rodadas"][-1]
        if idade_min(r["quando"]) <= VALIDADE_MEDIDA_MIN:
            return r
    except Exception:
        pass
    return None


def mede_agora():
    subprocess.run([sys.executable, os.path.join(BASE, "scripts", "portao_mede.py")],
                   cwd=BASE, timeout=300, capture_output=True)
    return json.load(open(PORTAO))["rodadas"][-1]


def carrega_estado():
    try:
        return json.load(open(ESTADO))
    except Exception:
        return {"despachos": {}, "fechado": False, "rodadas": 0}


def salva_estado(e):
    os.makedirs(os.path.dirname(ESTADO), exist_ok=True)
    json.dump(e, open(ESTADO, "w"), ensure_ascii=False, indent=1)


def main():
    r = rodada_valida()
    if r is None:
        r = mede_agora()
    # SEMPRE rejulga com a regra ATUAL: o JSON guarda o veredito da epoca, e regra que
    # endureceu (ex.: gancho vazio de __expo3d deixou de ser PASS) tem de valer ja.
    sys.path.insert(0, os.path.join(BASE, "scripts"))
    from portao_mede import julga
    v = julga(r)
    r["veredito"] = v
    r["pass"] = sum(1 for x in v.values() if x[0] == "PASS")
    r["total"] = len(v)
    est = carrega_estado()
    est["rodadas"] = est.get("rodadas", 0) + 1
    agora = time.time()

    falhas = {k: x for k, x in v.items() if x[0] != "PASS"}
    plano = {"quando": r["quando"], "pass": r.get("pass"), "total": r.get("total"),
             "fechado": len(falhas) == 0, "medidas": {k: x[1] for k, x in v.items()},
             "despachar": [], "avisos": []}

    if not falhas:
        if not est.get("fechado"):
            est["fechado"] = True
            plano["avisos"].append(
                "PORTÃO FECHADO: 5/5 PASS. O testador mediu e deu FUNCIONOU. "
                "Avisar todos os cargos que podem parar e entregar a tabela ao dono.")
        else:
            plano["avisos"].append("FECHADO e já avisado — nada a fazer nesta rodada.")
    else:
        est["fechado"] = False
        # agrupa as falhas por cargo
        por_cargo = {}
        for k, (_e, det) in falhas.items():
            cargo, meta = DONO.get(k, ("painel", "?"))
            por_cargo.setdefault(cargo, []).append((k, det, meta))

        candidatos = []
        for cargo, itens in por_cargo.items():
            ult = est["despachos"].get(cargo, 0)
            espera = (agora - ult) / 60.0
            if espera < COOLDOWN_MIN:
                plano["avisos"].append("%s: aguardando (último despacho há %d min, cooldown %d)"
                                       % (cargo, espera, COOLDOWN_MIN))
                continue
            linhas = []
            for k, det, meta in itens:
                linhas.append("- **%s** — medido agora: `%s` · alvo: %s" % (k, det, meta))
            recado = (
                "**TRATOR DE VERIFICAÇÃO — rodada %d · %d/%d PASS**\n\n"
                "O que a sua parte ainda impede, medido no build no ar (`%s`) "
                "às %s:\n%s\n\n"
                "**Ação:** corrigir a causa e me devolver o número novo. Não é para "
                "explicar — é para medir.%s"
                % (est["rodadas"], r.get("pass"), r.get("total"),
                   "bancada.listerfy.com.br", r["quando"][11:16], "\n".join(linhas), REGRA)
            )
            candidatos.append({"cargo": cargo, "recado": recado,
                               "criterios": [k for k, _, _ in itens]})

        # ---- o testador fecha o laço: ele mede por último, depois dos consertos
        ult_qa = est["despachos"].get("testador", 0)
        if (agora - ult_qa) / 60.0 >= COOLDOWN_MIN:
            tabela = "\n".join("- **%s**: %s — `%s`" % (k, x[0], x[1]) for k, x in v.items())
            candidatos.append({"cargo": "testador", "criterios": ["veredito"], "recado": (
                "**VOCÊ É QUEM DÁ O FUNCIONOU.** O portão foi medido agora no build no ar "
                "(`bancada.listerfy.com.br` — números em `conhecimento/portao/estado.json`):\n\n"
                "%s\n\n"
                "Sua tarefa: **medir você mesmo** (não acreditar no meu número) e dizer ao dono, "
                "em 1 linha, FUNCIONOU ou NÃO FUNCIONOU com o número que sustenta. Enquanto não "
                "for FUNCIONOU, os cargos continuam em laço — o seu veredito é o que fecha.%s"
                % (tabela, REGRA))})

        # ---- teto de concorrência (ver MAX_POR_RODADA)
        candidatos.sort(key=lambda c: PRIORIDADE.index(c["cargo"])
                        if c["cargo"] in PRIORIDADE else 99)
        for i, c in enumerate(candidatos[:MAX_POR_RODADA]):
            c["atraso_min"] = i * ATRASO_MIN
            plano["despachar"].append(c)
            est["despachos"][c["cargo"]] = agora
        for c in candidatos[MAX_POR_RODADA:]:
            plano["avisos"].append("%s: na fila (teto de %d por rodada; entra na próxima)"
                                   % (c["cargo"], MAX_POR_RODADA))

    salva_estado(est)

    if "--json" in sys.argv:
        print(json.dumps(plano, ensure_ascii=False, indent=1))
        return

    print("TRATOR — %s · %s/%s PASS · %s" % (plano["quando"], plano["pass"], plano["total"],
                                            "FECHADO" if plano["fechado"] else "EM LAÇO"))
    for k, d in plano["medidas"].items():
        print("  %-20s %s" % (k, d))
    for a in plano["avisos"]:
        print("  · " + a)
    for d in plano["despachar"]:
        print("\n--> DESPACHAR para %s (%s)" % (d["cargo"], ",".join(d["criterios"])))


if __name__ == "__main__":
    main()
