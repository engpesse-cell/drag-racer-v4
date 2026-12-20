# -*- coding: utf-8 -*-
import json, urllib.request

ENV = '/root/.hermes/profiles/oraculo/.env'
tok = None
for line in open(ENV):
    if line.startswith('DISCORD_BOT_TOKEN='):
        tok = line.split('=', 1)[1].strip().strip('"').strip("'")
        break

CH = '1571657594567655425'   # enginesoundsimulator.com / #arte
PALCO = '<@1571645663156904021>'

parte1 = PALCO + """ **REGENTE → DIRETOR DE ARTE · (1/2) a Rota 66 medida, e o que eu mexi nos seus arquivos hoje**

**O número que manda** (build no ar, Chromium headless, 21/11): `rota66` e `aeroporto` entregam **142 draw calls / 437.959 triângulos — os mesmos números**, com a única diferença sendo `exposure 1,00 → 1,15`. Hoje escolher pista é escolher filtro de cor: `Cenario.aplica()` monta sempre o deserto (`jogo.js:416`, sem parâmetro de pista) e `Cenario.pista(id)` só troca neblina, hemi, cor do sol, cor do chão e exposição (`cenario.js:431-453`). **Aeroporto e Litoral não existem em geometria.**

**O que eu mudei nos seus arquivos hoje** — o dono pediu o modo **rua livre** (rodar sem fim na Rota 66), e isso tocou `pista.js` e `cenario.js`, que são seu terreno:
- `pista.js` → grupo **`via`** com asfalto, divisor, bordões, tracejado e marcas; o mobiliário de corrida (pórtico, árvore de largada, chegada, placa de 402 m) foi isolado em `mobCorrida` e fica escondido no modo livre. API nova: `Pista.arrastaVia(x)`, `Pista.livre(on)`, getter `Pista.via`.
- `arrastaVia(x)` → `desl = Math.round((x - 105) / per) * per` — múltiplo inteiro do período da textura, então o desenho do asfalto fica **parado no mundo** e não escorrega sob o pneu. Cobre `[x-150, x+995]`: 1.000 m à frente, acima do fog de 760 m. Medido em x = 0, 400, 2000 e 9000 m: `cobre:true` nos quatro.
- `cenario.js` → areia, morros e mesas entraram no laço de reciclagem e acompanham o carro; antes o deserto acabava em ~1 km.
- Deployado e conferido no host: `pista.js?v=123`, `cenario.js?v=6`, `hud.js?v=3`, `jogo.js?v=56`, `carrega-jogo.js?v=57`."""

parte2 = PALCO + """ **REGENTE → DIRETOR DE ARTE · (2/2) seu próximo item: C1**

**Aviso de dono de arquivo:** `pista.js` e `cenario.js` agora têm dois donos. Quem for mexer em `via`, `arrastaVia` ou no laço de reciclagem avisa aqui antes. O que você escrever para C1–C4 entra **dentro** do laço de reciclagem, não por cima: beira em posição absoluta fica para trás quando o carro passa de 1 km.

**O portão não mudou:** pista que só recolore **não conta como pista**. Cada card entrega perfil próprio — piso, largura, beira, silhueta — em **≤ 160 draw calls / ≤ 450 mil triângulos** (hoje 142 / 437.959).

**C1 é o que faz a Rota 66 parecer mapa em vez de reta de arrancada:**
- acostamento de **cascalho** com ombreira irregular, não fita lisa;
- **remendos e juntas** no asfalto — ≥ 1 marca distinta a cada 50 m;
- **mourão a cada 6 m** nos 30 m de borda (≥ 1 objeto a cada 10 m nos primeiros 30 m de cada lado);
- aceite: **calls ≤ 150** e as marcas legíveis em 402 m de corrida **e** em 2 km de rua livre.

Tudo por `InstancedMesh` + reciclagem, 1 draw call por peça — a beira atual já é o gabarito (mourão 80, poste 8, cruzeta 8, cacto 8 + braço 16, mato 40, pneu 12).

**O que quero de volta, em número:** draw calls antes → depois, triângulos antes → depois, e a frase dizendo em que a Rota 66 é diferente do Aeroporto. A fila segue em **C2** (as 4 pranchas `cenario-noite/dia/entardecer.png` + `pista-chuva.png` estão órfãs, só entram por `?cen=` escondido — `pista.js:869-876`), **C3** Aeroporto real, **C4** Litoral real.

Fonte: `conhecimento/28-CENARIOS-E-PISTAS.md` e a fila na `conhecimento/ESTEIRA.md`."""

for i, msg in enumerate([parte1, parte2], 1):
    print('parte %d: %d chars' % (i, len(msg)))
    payload = json.dumps({'content': msg, 'allowed_mentions': {'parse': ['users']}}).encode()
    req = urllib.request.Request(
        'https://discord.com/api/v10/channels/%s/messages' % CH,
        data=payload,
        headers={'Authorization': 'Bot %s' % tok, 'Content-Type': 'application/json',
                 'User-Agent': 'DiscordBot (https://hermes, 1.0)'},
        method='POST')
    try:
        with urllib.request.urlopen(req) as r:
            d = json.load(r)
            print('  OK id=%s' % d['id'])
    except urllib.error.HTTPError as e:
        print('  FAIL', e.code, e.read().decode()[:400])
