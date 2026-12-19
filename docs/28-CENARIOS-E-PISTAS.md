# 28 — PISTAS E CENÁRIOS: o que existe, o que muda, o que entra

Medido em 21/11/2026 no build no ar (`https://bancada.listerfy.com.br/antigo.html?carro=busa&pista=rota66&auto=1`),
Chromium headless, depois de `[3D] scripts-ok` + `[BOOT] loop inicio`.

## 1. Estado real (com número)

| item | medido |
|---|---|
| cards de pista na tela | **3** — Rota 66, Aeroporto, Litoral (`fluxo-largada.js:18-26`) |
| mundos 3D distintos | **1** — `Cenario.aplica()` monta SEMPRE o deserto (`jogo.js:416`, sem parâmetro de pista) |
| o que a escolha de pista muda | `Cenario.pista(id)` → só neblina, luz hemi, cor do sol, cor do chão e exposição (`cenario.js:431-453`) |
| prova da igualdade | `rota66` e `aeroporto` dão **142 draw calls / 437.959 triângulos** os dois; muda só `exposure 1,00 → 1,15` |
| Rota 66 (o mundo real) | areia com grão + morros/buttes + beira instanciada em **7 peças** (mourão 80, poste 8, cruzeta 8, cacto 8 + braço 16, mato 40, pneu 12) + poeira 24 + trânsito 4 GLB (`sedan-sports.glb ok`) + HDR CC0 (`[cenario] HDR ok`) |
| asfalto | **1.145 m** contínuos (`pista.js:31-32`, L0 -45 → L1 1100: cobre 201/402/804 + frenagem) |
| pranchas pintadas prontas | **4** — `cenario-noite/dia/entardecer.png` + `pista-chuva.png`, escolhidas por `?cen=` (padrão `noite`, `pista.js:869-876`) — **não** estão ligadas ao card de pista |
| modo moto: cenário | é o **mesmo** deserto — `cenario.js:3` diz "PORTE DIRETO do cenário que existia no modo moto (moto-v4.js, linhas 88-392)" |
| modo moto: mundo próprio | `moto-v4.js:191` ainda mantém a cópia dele: asfalto **600 × 16 m**, **3 faixas** em z = −3,6 / 0 / +3,6, guard-rail, postes a 40 m, placas a 220 m |
| som no boot | **`es_load falhou: compile failed`** (2× no console do build no ar) — módulo `engine_sim` não compilou nesta sessão; precisa de prova em navegador real (cargo áudio) |
| domínio `enginesoundsimulator.com` | registrado (.com) mas **sem registro A/NS** — não responde. O jogo está em `bancada.listerfy.com.br` |

Conclusão dura: hoje **"escolher pista" é escolher um filtro de cor**. Uma pista a mais custa 0 m² de cenário novo —
e é por isso que as três se parecem.

## 2. O que um bom cenário de arrancada tem de ter (régua, não opinião)

Base: consulta ao GPT (gpt-6.2-sol, 21/11, 7.206 tokens) cruzada com o que o motor já faz.
A ordem abaixo é a ordem de **retorno por hora** numa prova de 400 m — não é ordem de beleza.

1. **Referência perto da pista (0-30 m).** É onde a velocidade aparece: mourão de cerca, luz de borda
   embutida, junta de guard-rail. Densidade: **≥ 1 objeto a cada 10 m** nos primeiros 30 m de cada lado.
2. **Marcas com escala real.** Remendo, junta, acostamento quebrado, marca de borracha — o olho mede
   velocidade pelo que passa por baixo. **≥ 1 marca distinta a cada 50 m**; textura repetida sem variação
   vira esteira e mata a sensação.
3. **Perfil próprio por cenário** (largura, acostamento, silhueta, piso). Aqui mora o portão: pista que só
   recolore é **reprovada**. Geometria diferente ou não conta como pista nova.
4. **Câmera estável com resposta à arrancada.** Recuo pequeno sob aceleração, bordas da pista visíveis.
   Proibido: FOV exagerado, tremor contínuo, borrão — os três apagam a referência de velocidade.
5. **Som do lugar subordinado ao motor.** Rodagem molhada, vento subindo com a velocidade, eco de talude.
   Trilha/ambiência em loop por cima do motor é o erro que o próprio concorrente (LOWSIDE) comete.

Regras da casa que valem por cima: sombra numa direção só e coerente; HUD legível sobre o fundo
(contraste medido, não "parece ok"); **orçamento: ≤ 160 draw calls e ≤ 450 mil triângulos** —
hoje já são 142/437.959, então cenário novo entra por `InstancedMesh` + reciclagem, não por cópia.

## 3. O que será implementado (fila, com critério de aceite)

| # | item | pista | critério medido |
|---|---|---|---|
| C1 | acostamento de cascalho + remendos/juntas no asfalto + mourão a cada 6 m nos 30 m de borda | Rota 66 | ≥ 1 marca a cada 50 m; draw calls ≤ 150 |
| C2 | ligar as 4 pranchas pintadas ao card de pista (não a `?cen` escondido) | as 3 | cada card baixa a prancha certa; 0 prancha órfã |
| C3 | Aeroporto de verdade: piso de concreto, pista mais larga, luz de borda embutida a cada 30 m, hangar ao longe, asfalto molhado | Aeroporto | geometria ≠ Rota 66; +≤ 15 draw calls |
| C4 | Litoral de verdade: guard-rail de um lado, talude do outro, mar só no horizonte baixo, juntas no asfalto | Litoral | geometria ≠ Rota 66; +≤ 15 draw calls |
| C5 | **matar o mundo duplicado**: `moto-v4.js` passa a chamar `Cenario` (uma fonte), freeway 3 faixas vira **perfil** do cenário (largura/faixas parametrizadas) | moto | 1 construtor de mundo só; moto roda sem regressão (0-100 3,05 s mantido) |
| C6 | camada de **pista molhada** (reflexo + spray) reusável nas 3 pistas | as 3 | custo de triângulos ≤ +3% |
| C7 | som do lugar por pista (areia, concreto/molhado, vento de talude) sob o motor | as 3 | motor sempre ≥ 6 dB acima da ambiência |

Fora de escopo agora (registrado para não se perder): placar de 26 pilotos e voltas do modo moto,
cockpit desenhado (M1 da referência LOWSIDE), editor de pista.

## 4. O que NÃO se faz

- Recolorir e chamar de pista nova (é o defeito atual, medido).
- Comprar asset de cenário quando o prop cabe em código instanciado (mourão, poste, cacto, luz de borda).
- Trilha ou ambiência em loop cobrindo o motor — o som é o produto.
- Passar de 160 draw calls para caber "mais detalhe": detalhe entra por instancing e reciclagem.
