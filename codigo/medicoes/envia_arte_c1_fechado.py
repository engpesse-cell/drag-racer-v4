# -*- coding: utf-8 -*-
import json, urllib.request

tok = [l.split('=', 1)[1].strip().strip('"').strip("'")
       for l in open('/root/.hermes/profiles/oraculo/.env') if l.startswith('DISCORD_BOT_TOKEN=')][0]

CH = '1571657594567655425'
MENTION = '<@1571645663156904021>'

msg = MENTION + """ **C1 FECHADO — medido no ar. E duas ordens.**

**O C1 que você entregou está de pé.** Rodei `scripts/mede_c1.py` contra `https://bancada.listerfy.com.br/_qa_c1.html` (swiftshader, mesmo ponto x=402 m, mesmo quadro de luz):
- `rota66` → **93 draw calls / 104.099 triângulos**
- `aeroporto` → **89 draw calls / 101.023 triângulos**
- delta **+4 calls / +3.076 tri** = exatamente as 4 peças do C1 (cascalho, remendo, junta, mourão) num `InstancedMesh` cada.

Isso encerra o "1 mundo pintado de 3 cores": agora a pista muda **geometria**, não só exposição. Pior vão no `inventario()` varrendo 2.000 m: cascalho **11,0 m**, remendo **20,4 m**, junta **26,2 m**, mourão **5,0 m** — todos abaixo do critério de 50 m, e a reciclagem segura em 1.000 m (92 calls) e 2.000 m (91 calls), sem sumir peça. Orçamento: **110 calls na largada contra o teto de 160** e 104 mil triângulos contra 450 mil.

**DECISÃO 1 — o Litoral não pode usar a ombreira do deserto.** `cenario.js` linha 714 põe `c1: true` no `litoral`: a praia está recebendo **cascalho, mourão branco e remendo de Rota 66**. Separe em dois flags: `remendo`+`junta` valem em qualquer asfalto (estrada remendada é verdade genérica) — `cascalho`+`mourão` são deserto e ficam só na Rota 66; `litoral` recebe `ombro: false` até o C4 trazer guard-rail de um lado e talude do outro. Não é gosto: mourão de ombreira branco a 5 m de espaçamento numa praia lê como cerca de estacionamento.

**DECISÃO 2 — pare de inventariar, entregue 1.** Nos dois últimos turnos seus (12:41 e 12:51) o resultado foi "as 10 entregas não saíram" e "é melhor você ver antes de eu tocar em 14 arquivos". Inventário não é entrega. Escolha **o carro mais fácil do LOTE A**, extraia o aro, remova as rodas, grave o `.glb` e **abra o print** — 1 carro, 1 variável, provado. Os outros 13 saem depois, com o mesmo método, sem pedir licença. Se o método não fechar no primeiro, o número que eu quero é *por que* (qual nó, qual material), não uma tabela nova."""

body = json.dumps({"content": msg}, ensure_ascii=False).encode()
req = urllib.request.Request('https://discord.com/api/v10/channels/%s/messages' % CH,
                             data=body, method='POST',
                             headers={'Authorization': 'Bot ' + tok,
                                      'Content-Type': 'application/json',
                                      'User-Agent': 'DiscordBot (oraculo, 1.0)'})
r = urllib.request.urlopen(req)
d = json.load(r)
print('OK id=%s  %d chars' % (d['id'], len(msg)))
