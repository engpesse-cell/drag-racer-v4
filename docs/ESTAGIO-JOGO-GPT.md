Reading additional input from stdin...
OpenAI Codex v0.169.0
--------
workdir: /tmp
model: gpt-6.2-sol
provider: openai
approval: never
sandbox: read-only
reasoning effort: none
reasoning summaries: none
session id: 01a1ebe0-0d9b-7cc0-a81c-3957ee10c4d2
--------
user
Consultoria de PRODUTO — jogo DRAG RACER V4 (arrancada 3D, three.js, celular+desktop, pt-BR).
Responda em português, em TABELAS e listas numeradas, sem introdução, sem teoria genérica.
Onde der número, dê número (horas, dias, %, ordem). Não repetas o que já está feito — assume.

## OBJETIVO DO DONO AGORA (18/11)
"Áudio eu considero resolvido. Voltamos à força total para o jogo: telas, jogabilidade, modo
história, criação de personagens, imagens da loja, equipamentos, produtos, cenários — fazer tudo
se encaixar 100%."

## ESTÁGIO MEDIDO HOJE (build no ar https://bancada.listerfy.com.br/, HTTP 200, 37.064 B)

### 1. Telas — 8 de hub no ar + corrida + resultado
`login → menu → garagem → pré-corrida (pre) → dinamômetro (dino) → loja & preparação → ranking →
perfil`, mais `#corrida` (HUD) e `resultado` (VITÓRIA/DERROTA com telemetria 60 ft / ET / MPH).
Medido por Playwright 1440×900: 7 telas do hub no DOM (`login, menu, pre, dino, loja, ranking,
perfil`), todas abrem, **0 pageerror**. Texto real de cada uma:
- menu: `GARAGEM — OS 21 MODELOS · 8 COM CARRO | DINAMÔMETRO | LOJA & PREPARAÇÃO | PISTA |
  RANKING | PERFIL`
- dinamômetro: lê ficha do carro (EJ25: 276 hp, 363 Nm, corte 6500, 1400 kg) mas escreve
  **"a curva de torque completa não é exposta pela API pública — até expor, não se desenha
  linha que não existe"**, e `TROCAS: caixa não informada`, `MARCHAS: —`.
- loja: lista 9 carros, **6 com `NULL HP · NULL NM`** (BMW E36, Audi B2, Corvette C5, Supra 2JZ,
  LFA, Corvette Z06) e escreve **"Preparação (motor, pneu, câmbio) ainda não tem peça publicada"**.
- ranking: `Sem dados de corrida ainda`. perfil: `CARTEIRA: sem dados`.

### 2. Corrida 3D — renderiza
Cena de largada medida (screenshot): carro azul (corpo em código `codigo:ej25`), faixa
quadriculada, árvore de largada acesa em verde, HUD completo (conta-giro, km/h, marcha, nitro
2,4 kg, água 82°, acelerador %, 0/402 m, cronômetro). **Defeito de câmera medido:** um poste
atravessa o carro no take "CÂMERA LADO" e o carro sai de quadro pela esquerda; o carro ocupa
~9% do quadro. Física/motor **congelados por ordem do dono** (60 ft 2,35 s medido no EJ25).

### 3. Carros — 21 na vitrine, 8 jogáveis
Com corpo 3D e ficha: ferrari (458), corvette (Z06), ej25 (corpo em código), ej22b, bmw (E36),
ls (Corvette C5), 2jz (Supra), audi (B2). Sem corpo: 13 (civic, vr6, opala, c10, lfa, f1, shovel,
busa, trx, kohler, radial5, radial9, merlin, mustang, camaro, gtr, porsche, m3, evo, hellcat,
rs3, rx7, supra-vitrine). Arquitetura: **um carro = um arquivo** `carros/<id>.js` +
registro `carros/index.js` (massa, marchas, curva, mu, Cd, área, peças).

### 4. Som — infra pronta
Worklet próprio (`som-worklet.js`) + `engine_sim` (AngeTheGreat) em Web Worker lendo amostras
`.mr` reais (33 arquivos, uma por motor). Correção de 17/11: **contrapressão** (antes 901 blocos
tocados contra 88.191 perdidos). API `Som.estado()` devolve `{pronto, blocos, rpm, nivel, canto,
torcida, perdidos}`. Caveat honesto: em Chromium headless o `AudioContext` não inicializa
(`ctx: none`, `blocos: 0`) — a prova de som vale no navegador do dono, não nessa medição.

### 5. Loja / equipamentos — CATÁLOGO PRONTO, TELA NÃO LIGADA
`pecas/catalogos.js` publicado (`/pecas/`, HTTP 200): **6 slots × 18 peças**, cada uma com
`preco` novo, `precoUsado` e `efeito` MEDIDO no carro. Exemplos reais:
- motor: `ls7_cam` R$ 18.000 / usado 11.000 (curva nova, 655 Nm @ 4.800) · `ls7_cam_cab`
  R$ 42.000 / 26.000 (corte 7.400, 672 Nm)
- câmbio: `tr6060_curto` R$ 22.000 / 14.000 (relações 2,97… / final 3,90) · `dct7` (7 marchas)
- diferencial: final 3,90 R$ 9.000 / 5.200
- embreagem: reforçada R$ 6.500 / 3.800 (capacidade 900 → 1.150 Nm)
- pneu: rua barato R$ 2.600 / 900 (mu 1,42) · slick R$ 12.000 / 6.000 (mu 2,15)
- acessório: shift light de corrida R$ 1.450 / 940 (15 LEDs + buzzer + delta)
`pecas/index.js` instala/precifica/vende com condição 0..1. **A tela da loja não lê isso** —
mostra outra coisa e diz que não há peça.

### 6. Arte — existe, espalhada, quase nada ligada
- **35 artes de tela/cenário** (`arte/lote/`): `tela-login`, `tela-lobby`, `tela-loja`,
  `tela-ranking`, `tela-perfil`, `tela-resultado`, `menu-garagem`, `cenario-dia/noite/entardecer/
  chuva`, `asfalto-*`, `arquibancada-publico`, `emblema-arrancada`, `badge-ranking`, `v4-garagem`.
- **lote1 (17/11, 1280×720→1536×864, FLUX dev fp8, prompt+seed+steps salvos em .json):**
  12 ambientes (`env-001-garagem-dia`, `env-002-oficina-dia`, `env-015-linha-chegada`,
  `env-016-boxes`…) e **4 PERSONAGENS com retrato travado**: `ch-instrutora-elena` (34 anos,
  instrutora de arrancada à noite), `ch-mecanico-marco`, `ch-rival-alex`, `ch-rival-maya`.
  `aprovacao: "pendente"` em todos. **Ligados no jogo: 2** (env-001 no fundo da garagem,
  env-002 na loja). Nenhum personagem em nenhuma tela.

### 7. Modo história — especificado, zero código
`conhecimento/10-MODO-ESTORIA-E-CONTEXTOS.md`: 8 contextos com superfície, distância,
exigência de carro, elenco (4-6 pilotos + chefe), economia local (prêmio e custo de entrada
crescem juntos) e chefe que desbloqueia a fase seguinte — Brooklyn 201 m, Copacabana 402,
Golden Gate 402 (concreto/névoa), Rota 66 804, Tóquio 201-402, Dubai 804, Saara 402 (só 4x4),
evento profissional. Pedido de física: **μ por superfície** (asfalto 1,0 · concreto 0,85 ·
molhado 0,6 · terra 0,55 · areia 0,35), gate por tração/pneu, perda por patinagem.
No código hoje: **não existe fase nem piloto** — só 402 m e o `carros.json` de vitrine.

## O QUE EU JÁ SEI QUE NÃO PODE SER A RESPOSTA
- Não mandar recalcular potência/curva/câmbio: congelado por ordem do dono.
- Não mandar gerar arte nova sem dizer onde ela entra: já temos 35 artes + 16 do lote1 paradas.
- Não propor "refazer as telas do zero": 7 telas estão no ar e funcionando.

## PERGUNTAS (responda nesta ordem, com número)
1. **Estágio:** para o objetivo "jogo jogável ponta a ponta com 1 carro, 100% encaixado", em que
   % está e qual é a conta? Liste os 10 itens que faltam, cada um com horas e dono (frente:
   Interface, Sistemas, Arte, Foto, Som, QA).
2. **Ordem de execução:** uma sequência de 3 ondas (o que fazer primeiro, o que destrava o quê),
   com horas por onda e o que roda em paralelo. O critério é: o dono abre o jogo e vê o quê ao fim
   de cada onda.
3. **Modo história:** dê o schema de dados (fase/piloto/chefe/economia/superfície) em JSON, a
   ordem de implementação em 6 passos, e como plugar sem reescrever o que existe (hoje: 1 pista,
   402 m, resultado com telemetria). Diga também o mínimo viável de "história" que já parece
   história (quantas fases, quantos rivais, o que é falado).
4. **Personagens:** com 4 retratos 16:9 já gerados (instrutora, mecânico, 2 rivais), onde exatamente
   cada um entra na tela para não virar "card com foto". Dê o desenho de tela (bloco, tamanho em
   px, o que é texto e o que é imagem), o mínimo de movimento que dá vida sem virar vídeo caro, e
   o que NÃO fazer. Diga se precisa gerar mais arte ou se 4 bastam para a primeira versão.
5. **Loja e equipamentos:** desenhe a tela de loja/preparação que mostra os 6 slots e 18 peças com
   preço novo/usado e efeito medido, sem mentir número e sem virar tabela de planilha. Diga o
   copy de cada estado (peça instalada, dinheiro insuficiente, peça usada). E responda: foto de
   peça gerada por IA (bancada/oficina) ou ícone desenhado — qual dá mais resultado por hora?
6. **Cenários:** temos 4 cenários de clima em imagem e 8 contextos de história. Como casar arte
   gerada (imagem 2D) com cena 3D sem parecer colagem: skybox, plano de fundo em profundidade,
   vídeo em loop, ou pista 3D com a arte só nas telas? Escolha UM caminho e justifique com custo.
7. **Corte:** se a meta é "100% encaixado" nesta semana, o que sai do escopo? Lista do que
   abandonar sem dó, com o motivo em uma linha.
8. **Risco:** os 3 riscos que mais podem queimar tempo nas próximas 48 h, e o sinal medível de
   cada um (o número que avisa antes de virar problema).
codex
## 1. Estágio — 40%

| Critério do recorte de 1 carro | Peso | Crédito hoje | Horas restantes |
|---|---:|---:|---:|
| Entrar, selecionar o EJ25 e chegar à largada | 15% | 15 | 0 h |
| Correr, cruzar a chegada e receber resultado com telemetria | 25% | 25 | 0 h |
| Enquadramento e leitura da corrida em celular e desktop | 10% | 0 | 8 h |
| Resultado que paga, atualiza a carteira e permite voltar | 15% | 0 | 6 h |
| Comprar, instalar e conferir a preparação na próxima corrida | 15% | 0 | 11 h |
| Completar um arco de história com personagens e desbloqueio | 15% | 0 | 13 h |
| Passar pelo ciclo completo nos dois formatos de tela | 5% | 0 | 6 h |
| **Total** | **100%** | **40** | **44 h** |

1. **Conta.** 40 de 100 pontos de aceite, calculados sobre a medição fornecida. Cada marco recebe crédito quando fecha pelo fluxo normal do jogador. A meta de 100% desta semana é **EJ25 → história → corrida → prêmio → compra e instalação → próxima corrida → conclusão do capítulo**, com retomada após recarregar.
2. **Dez entregas restantes.** As 44 h são horas-pessoa estimadas, com margem de ±25%. Os donos abaixo são frentes responsáveis.

| # | Entrega e aceite | Dono | Horas |
|---:|---|---|---:|
| 1 | Corrigir a câmera lateral e verificar enquadramento da largada à chegada | Interface | 5 |
| 2 | Ajustar HUD e controles para toque, teclado e mudança de orientação | Interface | 3 |
| 3 | Ligar carteira, entrada, prêmio e persistência. Recarregar o resultado credita R$ 0 adicionais | Sistemas | 6 |
| 4 | Ligar catálogo, compatibilidade, compra e instalação do EJ25 ao fluxo de corrida existente | Sistemas | 6 |
| 5 | Montar loja/preparação com 6 slots, preço novo/usado, efeito e estados de compra | Interface | 5 |
| 6 | Implementar fases, rivais, chefe e desbloqueio usando o fluxo atual de corrida | Sistemas | 6 |
| 7 | Ligar os 4 retratos a cenas, escrever as falas e associar artes de contexto | Arte | 5 |
| 8 | Fechar a navegação pós-prova com prêmio, próximo objetivo e retorno à preparação | Interface | 2 |
| 9 | Verificar largada, corrida e retorno ao hub com áudio em aparelho real | Som | 1 |
| 10 | Rodar aceites em celular e desktop, incluindo derrota, recarga e instalação | QA | 5 |
| | **Total** | | **44** |

## 2. Ordem de execução — 3 ondas

| Onda | Horas-pessoa | Ordem e dependências | Em paralelo | O que o dono vê ao fim |
|---|---:|---|---|---|
| **1. Fechar a corrida** | **16 h** | Corrigir câmera e HUD. Ligar resultado à carteira e garantir um único crédito por corrida. A carteira libera a compra na onda 2 | Interface faz câmera e controles enquanto Sistemas fecha carteira. QA testa vitória, derrota e recarga | Abre em celular ou desktop, corre de EJ25 com o carro em quadro, vê o prêmio no resultado e volta ao hub com saldo atualizado |
| **2. Fechar a preparação** | **12 h** | Ligar catálogo e compatibilidade antes de habilitar a compra. Aplicar a peça pelo fluxo existente de instalação e conferir o loadout na próxima largada | Interface monta a loja com os estados combinados. QA cobre compra e retomada | Abre a preparação, compara novo e usado, compra, instala e larga com a peça equipada |
| **3. Fechar o capítulo** | **16 h** | Ligar o progresso ao resultado, desbloquear o próximo duelo e encaminhar o jogador para ele. Passar pelo capítulo do início ao fim | Arte monta retratos, falas e fundos enquanto Sistemas liga fases e Interface fecha o pós-prova. Som e QA validam o fluxo integrado | Encontra Elena e Marco, enfrenta Alex e Maya, conclui o capítulo e retoma o progresso depois de recarregar |

1. **Capacidade.** Planejar 44 h de execução + 11 h de margem = **55 h-pessoa**. Em 3 dias úteis, reservar em média **18–19 h-pessoa por dia** entre as frentes. Sistemas concentra **18 h de execução** e precisa começar no primeiro dia.

## 3. Modo história

| Decisão | Primeira versão |
|---|---|
| Arco | **2 fases, 2 rivais, 2 corridas de 402 m.** Copacabana abre com Alex. Golden Gate fecha com Maya como chefe do capítulo |
| Adaptação desta semana | As duas fases usam a pista e a aderência atuais. Golden Gate ganha identidade na apresentação. Concreto, névoa em pista e multiplicadores de aderência ficam para a expansão |
| Elena | Antes de Alex, apresenta a meta e a largada. Após a derrota, indica uma ação com base no que o resultado realmente mediu |
| Marco | Na preparação entre duelos, explica uma comparação real de peça e aponta onde conferir o item equipado |
| Alex | Na pré-corrida, lança o desafio. Na vitória do jogador, indica que Maya é o próximo duelo |
| Maya | Na pré-corrida, estabelece a final do capítulo. No resultado, encerra a disputa e reconhece a vitória |
| Ritmo | **1–2 linhas por intervenção**, avanço por toque ou tecla, opção de pular. Derrota abre revanche na mesma fase |

O JSON usa preços e prêmios **propostos para teste**, em reais. Cada rival referencia o comportamento adversário já disponível na corrida. A superfície usa `muMultiplicador: null` com aplicação desativada para herdar a configuração atual.

```json
{
  "versao": 1,
  "faseInicialId": "copacabana",
  "economiaInicial": { "saldo": 3000, "moeda": "BRL" },
  "superficies": {
    "asfalto": { "muMultiplicador": 1.0 },
    "concreto": { "muMultiplicador": 0.85 },
    "molhado": { "muMultiplicador": 0.6 },
    "terra": { "muMultiplicador": 0.55 },
    "areia": { "muMultiplicador": 0.35 },
    "pista_atual": { "muMultiplicador": null }
  },
  "pilotos": {
    "alex": {
      "nome": "Alex",
      "retratoId": "ch-rival-alex",
      "adversarioPerfilId": "padrao",
      "falas": {
        "pre": "Você e eu na faixa. Te vejo na chegada.",
        "vitoriaJogador": "Boa passada. A Maya quer correr com você."
      }
    },
    "maya": {
      "nome": "Maya",
      "retratoId": "ch-rival-maya",
      "adversarioPerfilId": "padrao",
      "falas": {
        "pre": "Último duelo do capítulo. Vamos pra faixa.",
        "vitoriaJogador": "Você levou a final. Essa é sua."
      }
    }
  },
  "fases": [
    {
      "id": "copacabana",
      "ordem": 1,
      "nome": "Copacabana",
      "pistaId": "pista_atual",
      "distanciaM": 402,
      "superficie": {
        "contextoId": "asfalto",
        "corridaId": "pista_atual",
        "aplicarMultiplicador": false
      },
      "elegibilidade": {
        "carrosPermitidos": ["ej25"],
        "tracoesPermitidas": [],
        "pneusPermitidos": []
      },
      "pilotoIds": ["alex"],
      "chefePilotoId": null,
      "economia": {
        "entrada": 0,
        "premioPrimeiraVitoria": 5000,
        "premioRepeticao": 0
      },
      "desbloqueio": {
        "aoVencerPilotoId": "alex",
        "proximaFaseId": "golden_gate",
        "concluiCapitulo": false
      }
    },
    {
      "id": "golden_gate",
      "ordem": 2,
      "nome": "Golden Gate",
      "pistaId": "pista_atual",
      "distanciaM": 402,
      "superficie": {
        "contextoId": "concreto",
        "corridaId": "pista_atual",
        "aplicarMultiplicador": false
      },
      "elegibilidade": {
        "carrosPermitidos": ["ej25"],
        "tracoesPermitidas": [],
        "pneusPermitidos": []
      },
      "pilotoIds": ["maya"],
      "chefePilotoId": "maya",
      "economia": {
        "entrada": 0,
        "premioPrimeiraVitoria": 7000,
        "premioRepeticao": 0
      },
      "desbloqueio": {
        "aoVencerPilotoId": "maya",
        "proximaFaseId": null,
        "concluiCapitulo": true
      }
    }
  ]
}
```

| Passo | Implementação | Como pluga |
|---:|---|---|
| 1 | Carregar e validar fases, pilotos, superfícies e referências de desbloqueio | Registrar a pista atual como `pista_atual`. Listas vazias de tração e pneus significam acesso livre |
| 2 | Salvar versão, fase liberada, vitórias e capítulo concluído | Usar a mesma persistência da carteira. Atribuir um `raceId` único a cada largada |
| 3 | Adicionar **História** ao menu e carregar o duelo na pré-corrida | Passar `faseId` e `pilotoId` como contexto opcional. A corrida livre segue pela entrada atual |
| 4 | Iniciar o duelo com EJ25, loadout atual e pista de 402 m | Resolver `padrao` para o adversário existente. Manter o fluxo de largada, física e chegada |
| 5 | Consumir vitória/derrota no resultado existente | Registrar prêmio e progresso na mesma operação persistida. Deduplicar pelo `raceId` e pela primeira vitória da fase. Exibir a telemetria já emitida |
| 6 | Ligar falas, revanche, preparação e próximo duelo | Usar `pre`, loja e resultado como pontos de entrada. Validar derrota, vitória, recarga e conclusão |

## 4. Personagens — 4 retratos bastam

| Personagem | Entrada exata | Desktop a 1440 px | Celular a 390 px | Texto em HTML |
|---|---|---|---|---|
| **Elena** | Pré-corrida de Copacabana, antes da primeira largada | Cena **960 × 360 px**. Retrato **480 × 270 px** à esquerda e objetivo à direita | Cena **358 px** de largura. Retrato **358 × 201 px** acima da fala | Nome, 1 instrução e botão **Ir para a largada** |
| **Marco** | Loja/preparação, logo acima da primeira comparação após vencer Alex | Faixa de oficina **960 × 180 px**. Retrato **256 × 144 px** à esquerda | Faixa **358 px** de largura. Retrato **128 × 72 px** ao lado da fala | Uma observação sobre a peça em foco. O comparador mantém os valores |
| **Alex** | Pré-corrida, no painel do adversário; fala curta no resultado | Retrato **384 × 216 px** à direita da faixa do duelo | Retrato **358 × 201 px** acima do desafio | Nome, fala e meta da prova. No resultado, fala abaixo da telemetria |
| **Maya** | Pré-corrida da final e encerramento depois da telemetria | Retrato **480 × 270 px** à direita no duelo e à esquerda no encerramento | Retrato **358 × 201 px** acima da fala | Nome, chamada da final e fala de encerramento |

1. **Composição.** Cada retrato ocupa uma cena ligada à ação da tela. Na pré-corrida, Elena e Alex entram em sequência, com **1 retrato por vez**. Usar os pixels como referência de layout e reduzir conforme a largura disponível.
2. **Movimento.** Entrada única de **220 ms**, com opacidade e deslocamento de **8 px**. Troca de interlocutor em **160 ms**. Com movimento reduzido, a transição é instantânea.
3. **Evitar.** Grade de avatares, texto embutido nas imagens, zoom em loop, animação labial e modal que esconde a ação principal. **0 retratos novos** para a primeira versão. Incluir a aprovação dos 4 existentes no aceite da onda 3.

## 5. Loja e equipamentos

| Bloco | Desktop | Celular | Conteúdo e ação |
|---|---|---|---|
| Cabeçalho | EJ25 à esquerda, carteira à direita | EJ25 e saldo na mesma faixa | Saldo e botão **Voltar à pré-corrida** |
| Seletor de slot | 6 abas horizontais | 2 linhas de 3 botões | Motor, câmbio, diferencial, embreagem, pneus e acessórios |
| Peça equipada | Painel fixo acima da vitrine | Bloco compacto abaixo dos slots | Nome da peça e até 2 parâmetros que o catálogo sustenta |
| Vitrine | 3 colunas | Lista em 1 coluna | Ícone do slot, nome, até 2 efeitos e preços **Novo** e **Usado**. Mostrar somente o slot ativo e exibir a contagem retornada pelo catálogo |
| Comparação e compra | Painel lateral de **360 px** | Painel inferior com detalhe expansível | **Atual → com esta peça**, condição do usado, saldo após compra e botão **Comprar e instalar** |

1. **Catálogo.** Há duas leituras no pedido, **18 peças no total** e **18 por slot**. A tela usa os registros reais retornados por slot, com contagem derivada. Peça incompatível com o EJ25 aparece bloqueada com o motivo se o catálogo fornecer essa regra. A compra só habilita quando a compatibilidade está confirmada.
2. **Números.** Mostrar valor atual e valor de catálogo juntos quando ambos existirem, com a unidade e o contexto. Exemplo de pneu, quando a peça e a configuração atual sustentarem os valores: **Aderência do pneu 1,42 → 2,15**. Mostrar pico de torque ou corte somente para a peça compatível cujo dado foi publicado. O ET continua vindo da corrida.

| Estado | Copy |
|---|---|
| Instalada | **Instalada no EJ25** · **Equipada para a próxima corrida** |
| Saldo insuficiente | **Faltam R$ {diferença} para comprar esta peça.** |
| Usada | **Usada · {condição}% de condição · R$ {preço}** |
| Condição indisponível | **Condição indisponível** |
| Efeito indisponível | **Efeito sem medição publicada** |
| Incompatível | **Incompatível com o EJ25** · **{motivo}** |
| Compra concluída | **{peça} comprada e instalada.** · **Saldo de R$ {saldo}** |
| Falha sem alteração de saldo | **Compra não concluída. Seu saldo continua em R$ {saldo}.** |

3. **Ícone desenhado dá mais resultado por hora.** Fazer **6 ícones reutilizáveis**, um por slot, em **1,5–2 h**, dentro das 5 h da interface da loja. Um lote de **18 fotos de IA** exige cerca de **6–9 h** para geração, seleção, recorte e conferência visual. Usar a arte de oficina já ligada como ambiente da loja e reservar os ícones para identificação rápida.

## 6. Cenários — pista 3D com arte nas telas

| Onde | Aplicação |
|---|---|
| Mapa e pré-corrida | Usar as 4 imagens de clima como fundos de apresentação. Vincular cada contexto a uma imagem pelo clima e identificar a localidade em texto |
| Primeira versão | **Copacabana → dia. Golden Gate → arte de clima com melhor leitura para a apresentação.** Na pré-corrida, a ficha indica **402 m · Pista atual** |
| Corrida | A pista renderizada em 3D é a referência para enquadramento, iluminação e leitura do HUD |
| Resultado | Repetir a imagem da fase no cabeçalho em recorte menor, com telemetria sobre área sólida |
| Custo | **2–3 h**, incluídas nas 5 h de Arte, para mapear, recortar e validar as duas fases. Quando os 8 contextos entrarem, reutilizar as 4 imagens por clima com títulos e objetivos próprios |

1. O custo fica concentrado em enquadramento e legibilidade nas telas. A imagem 2D aparece inteira como apresentação e a corrida preserva a coerência de perspectiva quando a câmera se move.

## 7. Corte da semana

| # | Sai do escopo | Motivo |
|---:|---|---|
| 1 | Outros carros jogáveis e novos corpos 3D | O aceite fecha com EJ25. Cada carro extra multiplica combinações de loja, câmera e QA |
| 2 | Seis contextos restantes, provas de 201/804 m e requisitos por tração/pneu | Duas corridas de 402 m já entregam começo, avanço e final |
| 3 | Aderência por superfície, patinagem nova e clima ativo em pista | Dependem de autorização para alterar a física congelada |
| 4 | Curva completa e detalhamento novo de marchas no dinamômetro | Dependem de dados publicados e ficam fora do ciclo de compra e instalação |
| 5 | Fotos individuais de peças, retratos novos e cinematics | Seis ícones, quatro retratos e as artes existentes cobrem os pontos de decisão |
| 6 | Pistas 3D exclusivas por cidade | Consomem produção de cenário e validação extra de câmera |
| 7 | Ranking online, perfil expandido e economia de repetição | Carteira, primeira vitória e retomada local fecham o capítulo |
| 8 | Ajuste de áudio além do teste em aparelho real | A onda pede só um teste de regressão no fluxo integrado |

## 8. Riscos nas próximas 48 h

| # | Risco | Sinal de alerta | Ação dentro das 48 h |
|---:|---|---|---|
| 1 | Catálogo publicado com compatibilidade ou efeito do EJ25 incompletos | Até **T+12 h**, **0 peças** com preço válido, compatibilidade confirmada, efeito publicado e instalação verificada de ponta a ponta | Selecionar a primeira peça que passa pelos 4 critérios e fechar compra, instalação e largada antes de ampliar a vitrine |
| 2 | Recarga duplica prêmio, débito ou instalação | Em **10 repetições** com toque duplo e recarga, **1 divergência** entre saldo esperado, item equipado e progresso | Corrigir persistência e deduplicação antes de ligar o desbloqueio da história |
| 3 | Câmera continua falhando em formatos diferentes | Até **T+24 h**, em **6 largadas** divididas entre celular e desktop, **1** com poste cortando a carroceria ou carro saindo do quadro durante o take lateral | Ajustar posição e acompanhamento. Se o take ainda falhar, usar a câmera que passar no mesmo teste nos dois formatos |
tokens used
12,794
## 1. Estágio — 40%

| Critério do recorte de 1 carro | Peso | Crédito hoje | Horas restantes |
|---|---:|---:|---:|
| Entrar, selecionar o EJ25 e chegar à largada | 15% | 15 | 0 h |
| Correr, cruzar a chegada e receber resultado com telemetria | 25% | 25 | 0 h |
| Enquadramento e leitura da corrida em celular e desktop | 10% | 0 | 8 h |
| Resultado que paga, atualiza a carteira e permite voltar | 15% | 0 | 6 h |
| Comprar, instalar e conferir a preparação na próxima corrida | 15% | 0 | 11 h |
| Completar um arco de história com personagens e desbloqueio | 15% | 0 | 13 h |
| Passar pelo ciclo completo nos dois formatos de tela | 5% | 0 | 6 h |
| **Total** | **100%** | **40** | **44 h** |

1. **Conta.** 40 de 100 pontos de aceite, calculados sobre a medição fornecida. Cada marco recebe crédito quando fecha pelo fluxo normal do jogador. A meta de 100% desta semana é **EJ25 → história → corrida → prêmio → compra e instalação → próxima corrida → conclusão do capítulo**, com retomada após recarregar.
2. **Dez entregas restantes.** As 44 h são horas-pessoa estimadas, com margem de ±25%. Os donos abaixo são frentes responsáveis.

| # | Entrega e aceite | Dono | Horas |
|---:|---|---|---:|
| 1 | Corrigir a câmera lateral e verificar enquadramento da largada à chegada | Interface | 5 |
| 2 | Ajustar HUD e controles para toque, teclado e mudança de orientação | Interface | 3 |
| 3 | Ligar carteira, entrada, prêmio e persistência. Recarregar o resultado credita R$ 0 adicionais | Sistemas | 6 |
| 4 | Ligar catálogo, compatibilidade, compra e instalação do EJ25 ao fluxo de corrida existente | Sistemas | 6 |
| 5 | Montar loja/preparação com 6 slots, preço novo/usado, efeito e estados de compra | Interface | 5 |
| 6 | Implementar fases, rivais, chefe e desbloqueio usando o fluxo atual de corrida | Sistemas | 6 |
| 7 | Ligar os 4 retratos a cenas, escrever as falas e associar artes de contexto | Arte | 5 |
| 8 | Fechar a navegação pós-prova com prêmio, próximo objetivo e retorno à preparação | Interface | 2 |
| 9 | Verificar largada, corrida e retorno ao hub com áudio em aparelho real | Som | 1 |
| 10 | Rodar aceites em celular e desktop, incluindo derrota, recarga e instalação | QA | 5 |
| | **Total** | | **44** |

## 2. Ordem de execução — 3 ondas

| Onda | Horas-pessoa | Ordem e dependências | Em paralelo | O que o dono vê ao fim |
|---|---:|---|---|---|
| **1. Fechar a corrida** | **16 h** | Corrigir câmera e HUD. Ligar resultado à carteira e garantir um único crédito por corrida. A carteira libera a compra na onda 2 | Interface faz câmera e controles enquanto Sistemas fecha carteira. QA testa vitória, derrota e recarga | Abre em celular ou desktop, corre de EJ25 com o carro em quadro, vê o prêmio no resultado e volta ao hub com saldo atualizado |
| **2. Fechar a preparação** | **12 h** | Ligar catálogo e compatibilidade antes de habilitar a compra. Aplicar a peça pelo fluxo existente de instalação e conferir o loadout na próxima largada | Interface monta a loja com os estados combinados. QA cobre compra e retomada | Abre a preparação, compara novo e usado, compra, instala e larga com a peça equipada |
| **3. Fechar o capítulo** | **16 h** | Ligar o progresso ao resultado, desbloquear o próximo duelo e encaminhar o jogador para ele. Passar pelo capítulo do início ao fim | Arte monta retratos, falas e fundos enquanto Sistemas liga fases e Interface fecha o pós-prova. Som e QA validam o fluxo integrado | Encontra Elena e Marco, enfrenta Alex e Maya, conclui o capítulo e retoma o progresso depois de recarregar |

1. **Capacidade.** Planejar 44 h de execução + 11 h de margem = **55 h-pessoa**. Em 3 dias úteis, reservar em média **18–19 h-pessoa por dia** entre as frentes. Sistemas concentra **18 h de execução** e precisa começar no primeiro dia.

## 3. Modo história

| Decisão | Primeira versão |
|---|---|
| Arco | **2 fases, 2 rivais, 2 corridas de 402 m.** Copacabana abre com Alex. Golden Gate fecha com Maya como chefe do capítulo |
| Adaptação desta semana | As duas fases usam a pista e a aderência atuais. Golden Gate ganha identidade na apresentação. Concreto, névoa em pista e multiplicadores de aderência ficam para a expansão |
| Elena | Antes de Alex, apresenta a meta e a largada. Após a derrota, indica uma ação com base no que o resultado realmente mediu |
| Marco | Na preparação entre duelos, explica uma comparação real de peça e aponta onde conferir o item equipado |
| Alex | Na pré-corrida, lança o desafio. Na vitória do jogador, indica que Maya é o próximo duelo |
| Maya | Na pré-corrida, estabelece a final do capítulo. No resultado, encerra a disputa e reconhece a vitória |
| Ritmo | **1–2 linhas por intervenção**, avanço por toque ou tecla, opção de pular. Derrota abre revanche na mesma fase |

O JSON usa preços e prêmios **propostos para teste**, em reais. Cada rival referencia o comportamento adversário já disponível na corrida. A superfície usa `muMultiplicador: null` com aplicação desativada para herdar a configuração atual.

```json
{
  "versao": 1,
  "faseInicialId": "copacabana",
  "economiaInicial": { "saldo": 3000, "moeda": "BRL" },
  "superficies": {
    "asfalto": { "muMultiplicador": 1.0 },
    "concreto": { "muMultiplicador": 0.85 },
    "molhado": { "muMultiplicador": 0.6 },
    "terra": { "muMultiplicador": 0.55 },
    "areia": { "muMultiplicador": 0.35 },
    "pista_atual": { "muMultiplicador": null }
  },
  "pilotos": {
    "alex": {
      "nome": "Alex",
      "retratoId": "ch-rival-alex",
      "adversarioPerfilId": "padrao",
      "falas": {
        "pre": "Você e eu na faixa. Te vejo na chegada.",
        "vitoriaJogador": "Boa passada. A Maya quer correr com você."
      }
    },
    "maya": {
      "nome": "Maya",
      "retratoId": "ch-rival-maya",
      "adversarioPerfilId": "padrao",
      "falas": {
        "pre": "Último duelo do capítulo. Vamos pra faixa.",
        "vitoriaJogador": "Você levou a final. Essa é sua."
      }
    }
  },
  "fases": [
    {
      "id": "copacabana",
      "ordem": 1,
      "nome": "Copacabana",
      "pistaId": "pista_atual",
      "distanciaM": 402,
      "superficie": {
        "contextoId": "asfalto",
        "corridaId": "pista_atual",
        "aplicarMultiplicador": false
      },
      "elegibilidade": {
        "carrosPermitidos": ["ej25"],
        "tracoesPermitidas": [],
        "pneusPermitidos": []
      },
      "pilotoIds": ["alex"],
      "chefePilotoId": null,
      "economia": {
        "entrada": 0,
        "premioPrimeiraVitoria": 5000,
        "premioRepeticao": 0
      },
      "desbloqueio": {
        "aoVencerPilotoId": "alex",
        "proximaFaseId": "golden_gate",
        "concluiCapitulo": false
      }
    },
    {
      "id": "golden_gate",
      "ordem": 2,
      "nome": "Golden Gate",
      "pistaId": "pista_atual",
      "distanciaM": 402,
      "superficie": {
        "contextoId": "concreto",
        "corridaId": "pista_atual",
        "aplicarMultiplicador": false
      },
      "elegibilidade": {
        "carrosPermitidos": ["ej25"],
        "tracoesPermitidas": [],
        "pneusPermitidos": []
      },
      "pilotoIds": ["maya"],
      "chefePilotoId": "maya",
      "economia": {
        "entrada": 0,
        "premioPrimeiraVitoria": 7000,
        "premioRepeticao": 0
      },
      "desbloqueio": {
        "aoVencerPilotoId": "maya",
        "proximaFaseId": null,
        "concluiCapitulo": true
      }
    }
  ]
}
```

| Passo | Implementação | Como pluga |
|---:|---|---|
| 1 | Carregar e validar fases, pilotos, superfícies e referências de desbloqueio | Registrar a pista atual como `pista_atual`. Listas vazias de tração e pneus significam acesso livre |
| 2 | Salvar versão, fase liberada, vitórias e capítulo concluído | Usar a mesma persistência da carteira. Atribuir um `raceId` único a cada largada |
| 3 | Adicionar **História** ao menu e carregar o duelo na pré-corrida | Passar `faseId` e `pilotoId` como contexto opcional. A corrida livre segue pela entrada atual |
| 4 | Iniciar o duelo com EJ25, loadout atual e pista de 402 m | Resolver `padrao` para o adversário existente. Manter o fluxo de largada, física e chegada |
| 5 | Consumir vitória/derrota no resultado existente | Registrar prêmio e progresso na mesma operação persistida. Deduplicar pelo `raceId` e pela primeira vitória da fase. Exibir a telemetria já emitida |
| 6 | Ligar falas, revanche, preparação e próximo duelo | Usar `pre`, loja e resultado como pontos de entrada. Validar derrota, vitória, recarga e conclusão |

## 4. Personagens — 4 retratos bastam

| Personagem | Entrada exata | Desktop a 1440 px | Celular a 390 px | Texto em HTML |
|---|---|---|---|---|
| **Elena** | Pré-corrida de Copacabana, antes da primeira largada | Cena **960 × 360 px**. Retrato **480 × 270 px** à esquerda e objetivo à direita | Cena **358 px** de largura. Retrato **358 × 201 px** acima da fala | Nome, 1 instrução e botão **Ir para a largada** |
| **Marco** | Loja/preparação, logo acima da primeira comparação após vencer Alex | Faixa de oficina **960 × 180 px**. Retrato **256 × 144 px** à esquerda | Faixa **358 px** de largura. Retrato **128 × 72 px** ao lado da fala | Uma observação sobre a peça em foco. O comparador mantém os valores |
| **Alex** | Pré-corrida, no painel do adversário; fala curta no resultado | Retrato **384 × 216 px** à direita da faixa do duelo | Retrato **358 × 201 px** acima do desafio | Nome, fala e meta da prova. No resultado, fala abaixo da telemetria |
| **Maya** | Pré-corrida da final e encerramento depois da telemetria | Retrato **480 × 270 px** à direita no duelo e à esquerda no encerramento | Retrato **358 × 201 px** acima da fala | Nome, chamada da final e fala de encerramento |

1. **Composição.** Cada retrato ocupa uma cena ligada à ação da tela. Na pré-corrida, Elena e Alex entram em sequência, com **1 retrato por vez**. Usar os pixels como referência de layout e reduzir conforme a largura disponível.
2. **Movimento.** Entrada única de **220 ms**, com opacidade e deslocamento de **8 px**. Troca de interlocutor em **160 ms**. Com movimento reduzido, a transição é instantânea.
3. **Evitar.** Grade de avatares, texto embutido nas imagens, zoom em loop, animação labial e modal que esconde a ação principal. **0 retratos novos** para a primeira versão. Incluir a aprovação dos 4 existentes no aceite da onda 3.

## 5. Loja e equipamentos

| Bloco | Desktop | Celular | Conteúdo e ação |
|---|---|---|---|
| Cabeçalho | EJ25 à esquerda, carteira à direita | EJ25 e saldo na mesma faixa | Saldo e botão **Voltar à pré-corrida** |
| Seletor de slot | 6 abas horizontais | 2 linhas de 3 botões | Motor, câmbio, diferencial, embreagem, pneus e acessórios |
| Peça equipada | Painel fixo acima da vitrine | Bloco compacto abaixo dos slots | Nome da peça e até 2 parâmetros que o catálogo sustenta |
| Vitrine | 3 colunas | Lista em 1 coluna | Ícone do slot, nome, até 2 efeitos e preços **Novo** e **Usado**. Mostrar somente o slot ativo e exibir a contagem retornada pelo catálogo |
| Comparação e compra | Painel lateral de **360 px** | Painel inferior com detalhe expansível | **Atual → com esta peça**, condição do usado, saldo após compra e botão **Comprar e instalar** |

1. **Catálogo.** Há duas leituras no pedido, **18 peças no total** e **18 por slot**. A tela usa os registros reais retornados por slot, com contagem derivada. Peça incompatível com o EJ25 aparece bloqueada com o motivo se o catálogo fornecer essa regra. A compra só habilita quando a compatibilidade está confirmada.
2. **Números.** Mostrar valor atual e valor de catálogo juntos quando ambos existirem, com a unidade e o contexto. Exemplo de pneu, quando a peça e a configuração atual sustentarem os valores: **Aderência do pneu 1,42 → 2,15**. Mostrar pico de torque ou corte somente para a peça compatível cujo dado foi publicado. O ET continua vindo da corrida.

| Estado | Copy |
|---|---|
| Instalada | **Instalada no EJ25** · **Equipada para a próxima corrida** |
| Saldo insuficiente | **Faltam R$ {diferença} para comprar esta peça.** |
| Usada | **Usada · {condição}% de condição · R$ {preço}** |
| Condição indisponível | **Condição indisponível** |
| Efeito indisponível | **Efeito sem medição publicada** |
| Incompatível | **Incompatível com o EJ25** · **{motivo}** |
| Compra concluída | **{peça} comprada e instalada.** · **Saldo de R$ {saldo}** |
| Falha sem alteração de saldo | **Compra não concluída. Seu saldo continua em R$ {saldo}.** |

3. **Ícone desenhado dá mais resultado por hora.** Fazer **6 ícones reutilizáveis**, um por slot, em **1,5–2 h**, dentro das 5 h da interface da loja. Um lote de **18 fotos de IA** exige cerca de **6–9 h** para geração, seleção, recorte e conferência visual. Usar a arte de oficina já ligada como ambiente da loja e reservar os ícones para identificação rápida.

## 6. Cenários — pista 3D com arte nas telas

| Onde | Aplicação |
|---|---|
| Mapa e pré-corrida | Usar as 4 imagens de clima como fundos de apresentação. Vincular cada contexto a uma imagem pelo clima e identificar a localidade em texto |
| Primeira versão | **Copacabana → dia. Golden Gate → arte de clima com melhor leitura para a apresentação.** Na pré-corrida, a ficha indica **402 m · Pista atual** |
| Corrida | A pista renderizada em 3D é a referência para enquadramento, iluminação e leitura do HUD |
| Resultado | Repetir a imagem da fase no cabeçalho em recorte menor, com telemetria sobre área sólida |
| Custo | **2–3 h**, incluídas nas 5 h de Arte, para mapear, recortar e validar as duas fases. Quando os 8 contextos entrarem, reutilizar as 4 imagens por clima com títulos e objetivos próprios |

1. O custo fica concentrado em enquadramento e legibilidade nas telas. A imagem 2D aparece inteira como apresentação e a corrida preserva a coerência de perspectiva quando a câmera se move.

## 7. Corte da semana

| # | Sai do escopo | Motivo |
|---:|---|---|
| 1 | Outros carros jogáveis e novos corpos 3D | O aceite fecha com EJ25. Cada carro extra multiplica combinações de loja, câmera e QA |
| 2 | Seis contextos restantes, provas de 201/804 m e requisitos por tração/pneu | Duas corridas de 402 m já entregam começo, avanço e final |
| 3 | Aderência por superfície, patinagem nova e clima ativo em pista | Dependem de autorização para alterar a física congelada |
| 4 | Curva completa e detalhamento novo de marchas no dinamômetro | Dependem de dados publicados e ficam fora do ciclo de compra e instalação |
| 5 | Fotos individuais de peças, retratos novos e cinematics | Seis ícones, quatro retratos e as artes existentes cobrem os pontos de decisão |
| 6 | Pistas 3D exclusivas por cidade | Consomem produção de cenário e validação extra de câmera |
| 7 | Ranking online, perfil expandido e economia de repetição | Carteira, primeira vitória e retomada local fecham o capítulo |
| 8 | Ajuste de áudio além do teste em aparelho real | A onda pede só um teste de regressão no fluxo integrado |

## 8. Riscos nas próximas 48 h

| # | Risco | Sinal de alerta | Ação dentro das 48 h |
|---:|---|---|---|
| 1 | Catálogo publicado com compatibilidade ou efeito do EJ25 incompletos | Até **T+12 h**, **0 peças** com preço válido, compatibilidade confirmada, efeito publicado e instalação verificada de ponta a ponta | Selecionar a primeira peça que passa pelos 4 critérios e fechar compra, instalação e largada antes de ampliar a vitrine |
| 2 | Recarga duplica prêmio, débito ou instalação | Em **10 repetições** com toque duplo e recarga, **1 divergência** entre saldo esperado, item equipado e progresso | Corrigir persistência e deduplicação antes de ligar o desbloqueio da história |
| 3 | Câmera continua falhando em formatos diferentes | Até **T+24 h**, em **6 largadas** divididas entre celular e desktop, **1** com poste cortando a carroceria ou carro saindo do quadro durante o take lateral | Ajustar posição e acompanhamento. Se o take ainda falhar, usar a câmera que passar no mesmo teste nos dois formatos |
