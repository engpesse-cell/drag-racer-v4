# 04 — FOTO: enquadramento da câmera de jogo

Diretor de Foto. Arquivo: `cameras.js`. Bancada: `_teste/lab-camera.html` +
`_teste/varre_pitch.py` / `varre_pitch2.py` / `prova_pitch.py`.

## §1 A regra do quadro (medida, 16/11)

A câmera de jogo (`lado`) é lateral, lente longa, no lado do público, e precisa
entregar três coisas ao mesmo tempo:

1. carro do jogador entre **40% e 45% da LARGURA** do quadro;
2. rival **100% visível** e **100% acima do teto** do jogador (é o empilhamento do
   Drag Racer V3 em 3D);
3. os dois carros inteiros dentro do quadro, com o jogador **fora do HUD de baixo**.

O que manda no item 1 é o **FOV horizontal**, não o vertical: `TAN_H = 0,2341`
(= 15,0° verticais em 16:9). Em tela 4:5 o carro cresce para 47,7% (o FOV vertical
tem piso de 11,5°), ainda dentro da faixa.

## §2 h e z travados

`Z_CAM = 22` e `ALT_CAM = 9,2` (ponto eleito em `/tmp/eleito.json`). Antes eram
derivados (z=21, h=8,6). A fórmula do empilhamento virou **piso de segurança**:
se o vão entre as faixas mudar, o piso (8,48 m com vão 9 m) protege o rival.

## §3 O pitch do alvo — e por que a varredura 0,4→2,0 não podia dar certo

Varredura com h/z travados, 1280x720, só o `ay` variando (`varre_pitch2.py`):

| ay | caixa do jogador (px) | caixa do rival (px) | cyJ | HUD de baixo |
|---|---|---|---|---|
| -0,8 | 147–457 | **-27**–134 (cortado no topo) | 41,9% | 0 |
| **-0,5** | **176–485** | **2–163** | **45,9%** | **0** |
| 0,0 | 224–534 | 51–211 | 52,6% | 44 px |
| 0,4 | 263–573 | 90–250 | 58,1% | 83 px |
| 0,9 | 384–652 | 153–313 | 64,9% | 132 px |

Subir o alvo empurra TUDO para baixo: a varredura 0,4→2,0 era monótona e sempre
reprovada porque o domínio estava do lado errado do ótimo. Baixar demais corta o
rival no topo do quadro.

**O par de carros ocupa 483 px de altura; a faixa livre do HUD tem 400,6 px.** Não
cabe na faixa: 83 px têm de comer alguém. Eles caberão no **quadro** (2–486 de 720)
só no ponto em que a base do jogador encosta na linha do HUD (489,6 px) — e é
exatamente aí, `ay = -0,5`. Entre comer as rodas do jogador (o assunto do plano)
ou o teto do rival (que entra por cima, de propósito), come o rival.

**Guardado como ângulo, não como ponto:** `TAN_PITCH = 0,3895` (21,3° abaixo da
horizontal). O alvo é calculado de `alturaCam() - TAN_PITCH × (Z_CAM - zAlvo)`, então
se o set mudar o enquadramento se refaz sozinho em vez de apontar para o chão.

## §4 Provado no ar (16/11)

`prova_pitch.py` rodando o **código real** (`window.__plano('lado')`):

| tela | carro | rival | gap teto | cyJ | HUD baixo | dentro do quadro |
|---|---|---|---|---|---|---|
| 1280x720 | 43,7% | 100% | 13 px | 46,0% | **0 px** | J✓ A✓ |
| 1024x768 | 43,7% | 100% | 11 px | 46,9% | 0 px | J✓ A✓ |
| 864x1080 | 47,7% | 100% | 9 px | 48,0% | 0 px | J✓ A✓ |

Pose publicada (lida de `https://bancada.listerfy.com.br/_arrancada/`):
`pos [1, 9,2, 22] · alvo [1,4, -0,4985, -2,9] · fov 15,00` — bate com o eleito.

Antes: `ay 0,9` = 132 px de carro dentro do HUD de baixo (rodas atrás do painel).

## §5 Aberto

- Os takes (`painel`, `rasante`, `traseira`, `rodas`, `paralela`, `chegada`,
  `largada`) foram escolhidos com a câmera antiga (h 8,6 / z 21). **Não foram
  re-medidos** depois da trava: o corte do verde para `painel` e a volta para
  `lado` precisam passar pelos mesmos portões.
- O rival é escolhido por proximidade de pot/kg (`jogo.js:escolheRival`), sem
  olhar cor: dois carros de livery parecida no mesmo quadro quebram a leitura do
  empilhamento. Não é arquivo meu — fica para o dono da carroceria.
