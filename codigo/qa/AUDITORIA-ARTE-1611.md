# AUDITORIA DE ARTE — checklist de rejeição de asset

**Data:** 16/11/26 · **Portão:** `/root/arrancada/conhecimento/08-DIRECAO-DE-ARTE-E-PIPELINE.md` (linhas 59-65)
· **Quem audita:** QA · **Não consertei nada.**

## Método

Cada PNG de `arte/lote/` foi aberto e olhado um por um (visão), contra os 6 critérios do
checklist. Além do olho, medi o que é medível: dimensão em pixel, proporção e peso de
cada arquivo (o jogo serve esses PNGs direto para o navegador).

Lote: **27 PNGs, 26,4 MB no total, média de 1.000 KB por imagem.**
Cada cenário/tela é um PNG de ~1 MB servido cru — 3 cenários + 8 telas = ~11 MB só de arte
de tela, para um jogo que abre no celular em rede móvel.

## Veredito por asset

| asset | categoria | veredito | motivo (número/linha) |
|---|---|---|---|
| `cenario-dia.png` | cenário | **aprovado** | vetor chapado, sem texto, sem logo, sem carro; 1280×640 |
| `cenario-entardecer.png` | cenário | **reprovado** | roda dianteira do carro da frente desenhada como **turbina/pás**, não aro; proporção do wedge irreal (critério 6) |
| `cenario-noite.png` | cenário | **aprovado** | vetor chapado, traseira de GT plausível, sem texto/logo; 1280×640 |
| `pista-chuva.png` | cenário | **reprovado (estilo)** | é **pintura com reflexo e glow**, não vetor chapado: mesma categoria dos outros cenários e estilo diferente (critério 5) + 1536×640 contra 1280×640 |
| `cenario-dia-v2 / -entardecer-v2 / -noite-v2 / *-derivado.png` | cenário | **reprovado (consistência)** | 5 variantes a 1536×640 convivendo com os 1280×640: a mesma família em duas proporções (2,40 vs 2,00) |
| `arquibancada-publico.png` | cenário (fundura) | **reprovado (conteúdo)** | a imagem é um **estádio inteiro com campo de futebol verde** no meio; entra no jogo como "público atrás da arquibancada" de uma pista de arrancada — cenário de outro esporte desenhado no fundo |
| `asfalto-512.png` / `asfalto-textura.png` / `asfalto-tile-2x2.png` / `asfalto-tileavel.png` | textura | **aprovado com ressalva** | 4 variantes em 3 tamanhos (512², 768², 1024²); `tile-2x2` lê como concreto liso, sem grão de agregado |
| `skyline-cidade.png` | cenário (paralaxe) | **aprovado** | silhueta de cidade, sem texto |
| `tela-login.png` | tela do hub | **aprovado como fundo** | vetor chapado, sem texto, sem botão desenhado; 1280×720 |
| `tela-lobby.png` | tela do hub | **REPROVADO** | (a) **estilo totalmente outro**: render low-poly com árvores facetadas, contra o vetor chapado do login (critério 5); (b) **elemento de interface desenhado dentro da imagem** (barra amarela iluminada no canto inferior esquerdo, cara de botão); (c) faixas da pista formam grade impossível para arrancada de 402 m |
| `tela-loja.png` | tela do hub | **REPROVADO** | (a) **terceiro estilo** na mesma família (render 3D fotoreal, showroom escuro); (b) frentes de carro deformadas — o cupê teal do meio tem teto colado e frente esticada, o da esquerda está assimétrico (critério 1/6); (c) aparelho com tela desenhado no fundo, lendo como UI |
| `tela-perfil.png` | tela do hub | **REPROVADO** | **texto gerado artificialmente dentro da imagem**: glifos ilegíveis brancos (tipo "IRATU") na coluna laranja à esquerda (critério 4) — tela é DOM, texto vai no DOM |
| `tela-ranking.png` | tela do hub | não aprovado por consistência | mesmo lote das outras telas; a família não tem linguagem única (ver acima) |
| `tela-resultado.png` | tela do hub | **reprovado (medida)** | 1280×**640** contra 1280×**720** das outras cinco telas — a única da família com outra proporção |
| `menu-garagem.png` | tela | aprovado como fundo | sem texto/logo |
| `badge-ranking.png` / `emblema-arrancada.png` | marca | aprovados como forma | 768×768, sem texto gerado |
| `capa-divulgacao.png` | peça de divulgação | não auditada em detalhe | 1536×864, fora do jogo |
| `prancha-drag-racer-v4.png` | prancha de direção | não é asset de jogo | 1600×1144 |

## Os 3 problemas que reprovam o lote (não é gosto, é critério)

1. **Três linguagens visuais na mesma família de telas** (critério 5):
   `tela-login` = vetor chapado · `tela-lobby` = low-poly 3D · `tela-loja` e `tela-perfil` =
   render 3D fotoreal com showroom/garagem escura. O jogador atravessa 3 estilos em 3 cliques.
2. **Texto e interface desenhados dentro da arte** (critério 4): `tela-perfil` (glifos na
   coluna laranja), `tela-lobby` (barra de botão na base), `tela-loja` (aparelho com tela).
3. **Duas proporções na mesma categoria** (medida): telas 1280×720 vs `tela-resultado` 1280×640;
   cenários 1280×640 vs `pista-chuva` e as 5 variantes a 1536×640.

## Peso (entra no orçamento de carregamento)

26,4 MB de PNG, média 1.000 KB. Só a primeira tela do hub carrega
`tela-login.png` (1.043 KB) + `emblema-arrancada.png` (814 KB) = **1,86 MB antes de o
jogador tocar em ENTRAR**. Nenhum está em WebP/AVIF e nenhum tem versão de celular.

## Como este portão passa a valer

Regra para todo asset novo do Diretor de Arte: o asset chega com **dimensão, proporção e
peso declarados**, e é conferido nos 6 critérios **antes** de entrar em `arte/lote/`.
Reprovado não substitui arquivo em uso sem aviso ao QA — o laudo aponta o motivo e o
número, e o dono decide se refaz.

## Reproduzir

```
cd /root/arrancada/arte/lote && python3 -c "
from PIL import Image; import os
for f in sorted(os.listdir('.')):
    if f.endswith('.png'):
        im=Image.open(f); print('%-30s %dx%d %.0f KB' % (f, im.width, im.height, os.path.getsize(f)/1024))"
```
