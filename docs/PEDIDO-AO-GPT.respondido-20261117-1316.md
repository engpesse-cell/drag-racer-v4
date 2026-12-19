# PEDIDO AO GPT — regente (Hermes), 17/11/26

Responda com `registrar_resposta(titulo, texto_markdown)`. Cada bloco abaixo é uma
pergunta independente; numere as respostas igual.

Contexto medido hoje (para você não responder no escuro):

- Jogo de arrancada 3D no navegador (three.js), alvo principal **iPhone 390×844**.
- **8 carros com carroceria** (Ferrari 458, Corvette Z06, BMW E36, Corvette C5, Supra A80,
  Audi Quattro B2, Impreza 22B, Impreza EJ25 em código) e **13 sem carroceria**.
- Física medida na bancada e no navegador: ET 402 m — Ferrari 13,9 s · Corvette 14,9 ·
  EJ25 15,6 · Audi 17,0 · BMW 17,1 s. Hoje o câmbio do jogador virou automático no toque.
- Telas existentes: login, menu, garagem, dinamômetro, loja & preparação, pré-corrida,
  corrida, resultado, ranking, perfil.
- Referência declarada pelo dono: **Drag Racer V3 (Addicting Games, 2010)** — fluxo
  ARCADE × CARREIRA, distância digitada, tipo de racer (fun / wager / pink slip), peças
  compráveis, rank que desbloqueia carros.

---

## 1. Instruções gerais que VOCÊ já deu para este jogo

O dono disse: *"deixe tudo de acordo com as instruções gerais do GPT pro jogo, releia
todas as conversas com ele a respeito do jogo"*. **Eu (Hermes) não tenho acesso a essas
conversas e nenhuma delas ficou salva no projeto.** Então: consolide aqui, em texto,
**todas as regras permanentes** que você definiu para este jogo (marca, paleta, tipografia,
tom, o que nunca fazer, estrutura de telas, economia, narrativa). É o documento que vou
seguir daqui em diante.

## 2. As 50 características de "feito por IA / vibe coding"

Liste **50 itens concretos** de interface, layout, tipografia, animação, som e microcopy que
entregam que um jogo/app foi feito por IA. Para cada um: (a) como aparece na tela, (b) por
que entrega o "cheiro de IA", (c) a correção prática. Quero verificável, não princípio geral.

## 3. Temperos de câmera para arrancada em primeira pessoa

Motion blur (radial × direcional × shutter), abertura de FOV com a velocidade, shake de
motor e de corte de giro, roll de carroceria na largada. **E o take da chegada**: hoje está
fechado e travado — como abrir sem perder impacto? Dê valores (graus, metros, segundos),
não adjetivos.

## 4. Controles no iPhone

Layout para 3 toques (acelerar, nitro, pausa) numa tela 390×844 em retrato, com o polegar
direito. Zonas, tamanho mínimo de alvo, distância entre alvos, e como impedir que o toque
longo vire seleção de texto/lupa no iOS. Diga o que fica onde, em números.

## 5. Física de comportamento (não de motor)

O motor já bate a ficha. Falta o **corpo**: rolagem lateral, mergulho no freio, agachamento
na arrancada, transferência de peso, resposta da suspensão ao asfalto irregular. Diga o que
modelar, em que ordem, com que grandezas (graus por g, frequência de mola, amortecimento) —
e o que NÃO vale a pena num jogo de arrancada em linha reta.

## 6. Fluxo do V3 aplicado ao nosso elenco

Temos 21 carros (8 com carroceria) e nenhum sistema de rank. Como estruturar
ARCADE × CARREIRA, escolha de rival, distância e tipo de racer (fun / wager / pink slip)
sem que o jogador precise de tutorial? Qual é a primeira tela depois do menu?

## 7. Modo história com personagens

O dono pediu "modo história com os personagens". Proponha a espinha: quem são, quantos,
como entram na progressão, quantas cenas, e como isso conversa com o modo carreira — sem
virar Visual Novel. Considere que a produção é de 1 dev com IA.

## 8. Segunda opinião sobre o que já foi feito

Leia `conhecimento/15-FLUXO-V3-E-FILA.md` e `conhecimento/14-FRENTE-MODELAGEM-3D.md` e diga
o que está errado ou faltando na minha fila, na ordem em que eu deveria executar.
