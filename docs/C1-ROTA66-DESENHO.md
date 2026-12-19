# C1 — ROTA 66: desenho de cena, orçamento e aceite (Diretor de Arte, 17/11)

**Baseline medido pelo regente no build no ar** (Chromium headless): `rota66` e `aeroporto`
entregam **os mesmos 142 draw calls / 437.959 triângulos**; a única diferença é
`exposure 1,00 → 1,15`. `Cenario.aplica()` (`jogo.js:416`) monta sempre o deserto e
`Cenario.pista(id)` (`cenario.js:431-453`) só troca neblina, hemi, cor do sol, cor do chão e
exposição. **Consequência: hoje escolher pista = escolher filtro de cor.** Isso é o defeito.

Teto do mundo: **160 calls / 450.000 triângulos**. Item C1 tem de caber em **≤ 150 calls**
(ou seja, sobra ≤ 8 calls sobre o baseline de 142) — logo C1 **não pode acrescentar mais de
8 draw calls**, e cada família de prop = **1 call** (InstancedMesh).

## A frase (o aceite é uma frase, não um adjetivo)

> **Rota 66** é asfalto gasto de estrada velha: acostamento de cascalho com ombreira irregular,
> remendo e junta a cada ~40 m, mourão de madeira a cada 6 m na borda — **paisagem horizontal,
> vazia, com um objeto a cada 50 m**.
> **Aeroporto** é piso de concreto com junta reta e regular, sinalização pintada e luminária de
> pista alta, **sem mourão, sem cascalho, sem remendo** — geometria e material diferentes, não
> filtro de cor.

Se as duas cenas tiverem a mesma contagem de calls e os mesmos props, **não está entregue**,
mesmo que a cor esteja certa.

## Orçamento de C1 por família (1 draw call cada, InstancedMesh + reciclagem)

| família | geometria | instâncias nos 30 m de borda | calls | tris/inst | tris totais |
|---|---|---|---|---|---|
| mourão de madeira (6 m) | caixa 0,12×0,95×0,12 + faixa refletiva pintada na textura | 5 | 1 | 12 | 60 |
| ombreira de cascalho (irregular) | faixa de 20 m com 12 segmentos de altura variável | 2 | 1 | 24 | 48 |
| remendo de asfalto | chapa plana 3,2×5,0 m (textura de remendo escuro) | 1 a cada 40 m | 1 | 2 | ~6 |
| junta / trinca | chapa 0,05×2,6 m | 1 a cada 40 m | 1 | 2 | ~6 |
| tufo de mato seco | 3 quads cruzados | 6 | 1 | 6 | 36 |
| placa de KM / marco | poste + chapa (já existe o padrão das marcas de distância) | 1 a cada 50 m | 1 | 12 | 12 |

**Total C1: 6 draw calls, ~168 triângulos por janela reciclada.** Caberia até 8 calls de folga
— sobra 2 calls para um 7º prop se a leitura pedir (ex.: cerca de arame farpado).

Regra da casa (aviso do dono de arquivo): tudo entra **dentro do laço de reciclagem** de
`pista.js`/`cenario.js` (grupo `via`, `Pista.arrastaVia(x)`, `Pista.livre(on)`), **nunca em
posição absoluta**. Mourão acompanha a reciclagem do acostamento; se um sair de quadro, o
vizinho assume o lugar dele — é isso que permite os 2 km de rua livre sem crescer o pool.

## Marca distinta ≥ 1 a cada 50 m (medível)

Contagem mínima na janela de 50 m: **1 marco de KM** (12 tris, 1 call) + **8 mourões** +
**1 remendo** + **1 junta** + **2 blocos de ombreira** + **6 tufos**. Se a varredura de 50 m em
50 m achar menos que isso, a cena está vazia e o teste falha — a medida é `conta_marcas(x0, x0+50)`.

## Legibilidade nos dois regimes

- **402 m de corrida** (câmera travada em z 22, fov 15): mourão e marco precisam de altura
  aparente ≥ 6 px na tela; remendo e junta, contraste ≥ 3:1 contra o asfalto do próprio jogo.
- **2 km de rua livre** (câmera perseguição, velocidade alta): a marca dominante vira o marco
  de KM e o remendo, porque mourão a 6 m já vira serrilha. Cada família tem de estar presente
  em **pelo menos duas escalas de detalhe** (perto: mourão/ombreira; longe: marco/remendo).

## Como provo (o que vou medir quando executar)

1. `renderer.info.render.calls` e `.triangles` no perfil `rota66`, **antes 142 / 437.959**
   → alvo **≤ 150 / ≤ 438.200** (as 6 famílias somam ~1.000 tris por janela, mas só a janela
   visível conta — o pool reciclado não multiplica).
2. `conta_marcas(0..50)`, `conta_marcas(50..100)` … até 402 m e até 2.000 m.
3. Print das duas cenas lado a lado (Rota 66 × Aeroporto) com a **mesma câmera**, para provar
   que a diferença é geometria/material e não exposição — e o `exposure` igualado a 1,00 nas
   duas no print, senão a comparação mente.

## Pendência declarada

O item **continua aberto**: este turno fecha **desenho + orçamento + critério**. Falta executar
(as 6 famílias instanciadas, dentro da reciclagem) e medir `calls/triangles` antes → depois no
build no ar, com 3 execuções. Não reporto "depois" sem esse número.
