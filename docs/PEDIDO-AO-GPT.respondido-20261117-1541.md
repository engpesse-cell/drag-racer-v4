
---

# SEGUNDA LEVA — 17/11, depois do teste no Mac do dono

## 9. As 100 características de "cara de vibe coding"

O dono pediu **100** (não 50) itens concretos que fazem um jogo parecer feito por IA —
interface, layout, tipografia, animação, som, física visível, câmera, microcopy, estados
vazios, loading, transições, HUD. Para cada um: como se manifesta, por que entrega o
"cheiro", e a correção prática. Quero lista numerada, verificável item por item.

## 10. Paridade com a interface do Drag Racer V3

O dono: *"a interface de menus tem que ser mais parecida com a do V3, o pessoal já está
acostumado"*. Descreva a árvore de telas do V3 (o que aparece em cada uma, ordem dos
botões, o que fica no rodapé), e como adaptar mantendo a nossa identidade visual. Quero o
mapa de telas, não adjetivos.

## 11. Laboratório de suspensão/carroceria (carro-protótipo)

O dono: *"física da carroceria/suspensão não existe; talvez criar um laboratório com um
carro-protótipo só para alinhar isso, igual fizemos com o motor, conta-giros e câmbio"*.
Desenhe esse laboratório: quais grandezas aparecem na tela, quais sliders, qual cena
(rampa, frenagem, largada), quais gráficos, e o que é "aprovado". Depois, o modelo físico
mínimo que faz o corpo do carro responder (mola, amortecedor, barra estabilizadora,
transferência de carga, pitch/roll) — com os números iniciais para um carro de 1.400 kg.

## 12. Qualidade dos modelos 3D

O 22B/Subaru que está no jogo tem rodas soltas, painéis com buraco e proporção errada.
Diga: como avaliar um modelo de carro antes de entrar no jogo (checklist objetivo),
e se vale usar TRELLIS/Hunyuan para gerar carroceria — ou se carro de jogo só se faz
modelando. Se houver caminho de geração, qual e com qual licença.

## 13. Dinâmica de largada (o dono descreveu; quero o seu desenho e o que falta)

Regra do dono, textual: o carro começa **parado**. Com **câmbio manual**: jogador com o pé
na embreagem, acelerando com a 1ª engatada, esperando a árvore; no verde solta a embreagem
no giro ideal e controla a potência no toque para não destracionar o pneu (é o que lapidamos
em bancada.listerfy.com.br/lab). Com **dupla embreagem**: 1ª engatada, acelerador no fundo
com o shift apertado (launch control quando o carro tem), no verde solta o shift. Com
**câmbio 100% automático**: aperta o espaço na hora certa.

Além disso: mesmo com tudo carregado, **cada corredor dá o OK de pronto**; enquanto isso pode
esquentar pneu, motor, etc.; só depois começa a preparação e a contagem da árvore.

Perguntas: como você desenharia essa fase de "prontidão + aquecimento"? Quais estados, qual
HUD em cada um, o que é medido (temperatura de pneu, temperatura de motor, giro de largada)?
Como o jogo comunica o "giro ideal" sem tutorial? Qual o modelo de embreagem/launch control
que devo portar do laboratório para a corrida?

## 14. Regras de aposta e revanche

Ordem do dono: **"quem queimar a largada X vezes perde a corrida"**; e um **modo melhor de 3**:
o perdedor pode **aumentar a aposta** para pedir mais uma chance (não perder o dinheiro ou o
carro que apostou); o ganhador **aceita ou recusa**.

Perguntas: como estruturar isso sem virar cassino confuso? Quantas queimas = derrota (2? 3?),
o que conta como queima, como o "melhor de 3" conversa com a aposta dobrada, o que acontece
com o dinheiro no meio (escrow), e como isso aparece na tela antes da largada.

## 15. O que mais você implementaria DENTRO da corrida

O dono pediu a sua opinião aberta: *"pergunte ao ChatGPT o que mais ele implementaria e como
ele faria toda essa dinâmica de jogo já dentro da corrida"*. Liste, em ordem de impacto por
hora de trabalho: dinâmica de corrida (reação, troca, nitro, temperatura, quebra), feedback
(som, câmera, HUD, partículas), consequências (desgaste, prêmio, aposta), e o que você
deliberadamente NÃO colocaria num jogo de arrancada.

## 16. Loja e preparação SEPARADAS (ordem do dono 17/11)

O dono: *"loja e preparação na mesma tela está errado — uma coisa é loja, inclusive cada uma
com seu vendedor e ambiente"*. Especifique: quantas lojas/ambientes (peças por categoria?
concessionária? oficina?), quem é o vendedor de cada uma, o que aparece na tela (vitrine,
preço, condição usado/novo), e o roteiro de compra em passos. Quero o mapa de telas.

## 17. Fluxo do V3 na prática: garagem vazia e primeiro carro

O dono: *"o jogador entra numa garagem vazia, a primeira coisa é comprar um carro barato"*.
Descreva o fluxo do V3 passo a passo (o que a tela mostra, quais botões, o que o jogador
pode e não pode fazer sem carro) e como adaptar ao nosso: qual é o carro inicial barato do
nosso elenco de 21, qual o preço, e como o jogador chega à primeira corrida sem tutorial.

## 18. Personagens e HUD

(a) Onde estão os personagens? Como apresentá-los (retrato, busto, fala curta) sem virar
visual novel, e quem são os primeiros (o GPT já propôs 2 recorrentes + 3 rivais + chefe).
(b) O HUD da corrida: o dono quer o do laboratório (conta-giros analógico + indicador de
marcha + árvore). Especifique o que fica na tela, em que posição e tamanho em 390×844 e
1440×900, com os limites de safe area.

## 19. Três frentes separadas: CARROCERIA · RODA · PNEU (tese do dono, 17/11)

O dono levantou: *"o céu era esses modelos nem saírem com rodas — afinal as rodas serão
elementos modificáveis (rodas, pneus etc.)"* e propôs **uma frente só de carroceria, outra
só de roda, outra só de pneu**.

Minha leitura técnica (para você criticar): a carroceria sai SEM roda (malha fechada, sem
recorte de caixa de roda além do vão), e o carro passa a ter **âncoras de montagem** por eixo
(`mount_fl`, `mount_fr`, `mount_rl`, `mount_rr`) com: offset (x,y,z), raio nominal, largura de
aro, PCD/furação, offset (ET). Roda = peça (aro) e pneu = composto (medida + curva de μ), que
é exatamente o que o catálogo de peças já tem no slot `pneu`.

Perguntas:
1. É assim mesmo? O que eu não estou vendo (ex.: modelo precisa do recorte de caixa de roda
   casado com o aro máximo, cambagem, curso de suspensão batendo no pneu)?
2. Como fica o **contrato de asset** de cada frente (o que a carroceria promete, o que a roda
   promete, o que o pneu promete), em campos concretos?
3. Como migrar os 8 modelos atuais que já vêm com roda embutida — cortar a malha, esconder por
   nome/geometria, ou aceitar dois formatos por um tempo?
4. Ordem de produção: qual frente primeiro para o jogo não parar, e o que dá para paralelizar
   entre as três sem retrabalho?
5. Como isso aparece para o jogador (trocar roda muda o quê na ficha e no visual, e com que
   prova de que mudou)?

---

# TERCEIRA LEVA — 17/11 (Oráculo, depois do portão da foto)

## 20. Dados que já respondem parte do bloco 12 (imagem → 3D) e a pergunta que sobra

Medi hoje, com foto real de Corvette Z06 no Space público `tencent/Hunyuan3D-2.1`:

- tempo **17,9 s** (16,9 s forma + 0,9 s remoção de fundo), malha **306.104 faces**, 5,26 MB;
- **1 malha, 1 primitiva, 0 material, 2 nós** — nada separado por partes;
- comprimento 4,46 m ok, mas **largura 2,99 m contra 1,93 m do carro real (+55%)**;
- **roda fundida no para-lama** (sem cava), peça solta flutuando na coluna.

Ferramentas: `PartCrafter` (NeurIPS 2025, **MIT**, ≥8 GB VRAM, `--num_parts N`, demo público suspenso);
`SAM 3D` (Meta) é licença de pesquisa, fora de produto comercial; `TRELLIS` segue MIT (o Space
oficial está em CONFIG_ERROR hoje). Preço de placa (Runpod comunidade): A5000 24 GB US$ 0,16/h ·
4090 US$ 0,34/h.

Perguntas: (a) existe caminho melhor que o PartCrafter para "foto → carro com partes separadas
(rodas que giram, vidro, portas)"? (b) vale queimar um pod de GPU para testar o PartCrafter num
carro real, ou a conclusão correta é que carro de jogo se modela e a IA serve só de bloco de
silhueta?

## 21. Portão do dono: "sempre comparar com a foto real lado a lado, 100% condizente" — preciso do critério objetivo

Ordem textual do dono hoje: *"sempre comparar com a foto real do carro lado a lado e verificar se
está 100% condizente"*. Montei a página de comparação (foto real | malha 3/4 | malha em perfil, com
as medidas impressas). O primeiro corpo em código (Lexus LFA) passa na ficha e **reprova na foto**:

| medida | malha | ficha |
|---|---|---|
| entre-eixos | 2,605 m | 2,605 m |
| altura | 1,2218 m | 1,220 m |
| largura (sem retrovisor) | 1,867 m | 1,895 m |
| comprimento | 4,5575 m | 4,505 m |

Reprovado pela vista, em ordem de gravidade: (1) costado em laje, sem vinco/ombro nem rebaixo de
porta; (2) cabine é uma caixa sobre um deck — para-brisa e vigia não continuam capô e tampa;
(3) nariz arredondado sem boca de grade; (4) traseira reta e cega; (5) arco de roda é buraco escuro,
não lábio que abraça o pneu; (6) falta a entrada de ar lateral atrás da porta; (7) roda lê pequena;
(8) carroçaria alta para a roda.

Perguntas: (1) quais **razões adimensionais** devo exigir para dizer "condizente"
(altura/comprimento, entre-eixos/comprimento, altura do vidro/altura, posição do teto/comprimento,
diâmetro da roda/altura) e com que **tolerância em %**? (2) quais **pontos** marcar em cada foto
para medir isso de forma repetível? (3) qual o **mínimo de vistas** (perfil, 3/4 dianteiro, 3/4
traseiro, frontal) para aprovar um corpo?

## 22. Técnica: como desenhar ombro, cowl contínuo e lábio de arco em código (sem CSG)

O que fiz: loft de seções transversais ao longo de X (anel aberto embaixo, 9 pontos por seção) +
**cabine como sólido separado** por cima da cintura + vidro como "pele" sobre o teto e janelas 1 cm
fora do costado. Resultado: 3.246 triângulos, 4 rodas em grupos próprios, e um carro que lê como
cupê, mas com costado liso de laje.

Perguntas: (1) para criar **vinco lateral/ombro** e o rebaixo da porta sem CSG, o caminho é aumentar
a resolução do anel com uma quebra explícita de tangente (aresta dura) ou modelar a lateral como
faixa separada? (2) como fazer **para-brisa e capô contínuos** (cowl) sem retopo manual? (3) existe
alguma referência de "car body from cross-sections" que eu deva seguir à risca (não quero inventar
gramática de forma)?

## 23. Ordem de produção quando as três frentes do bloco 19 entrarem

Hoje: 2 carros jogáveis com GLB decimado — Ferrari 84.114 triângulos (de 358.788), Corvette 43.817
(de 203.763), arquivos 356 KB e 235 KB; cena de pista medida em **94.892 triângulos / 69 draw
calls**. Corpo em código do LFA: 3.246 triângulos.

Fila proposta: LFA → Camaro SS → Mustang GT → GT-R → 911 → M3 → Evo → Hellcat → RS3.

Pergunta: essa ordem **evita retrabalho** quando a carroceria passar a sair sem roda (contrato do
bloco 19)? Vale modelar os 8 restantes em código **agora**, ou esperar o contrato de asset da
carroceria para não refazer os vãos de roda duas vezes?
