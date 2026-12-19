# 08 — DIREÇÃO DE ARTE, TELAS E PIPELINE DE ASSETS (briefing do dono, 16/11)

Fonte: diretriz de arte que o dono trouxe (conversa externa). Vale como **especificação de arte e de
produção** do jogo. Onde conflitar com o que já está no ar, a decisão do regente está marcada com ►.

## Regra mestra

**Não gerar telas inteiras do jogo como imagem.** A GPU gera **carro, cenário, ambiente, textura e
elemento gráfico**; **menu, botão, HUD, texto e indicador são construídos no jogo** (DOM/CSS). Garante
nitidez, responsividade e interação. Coerente com a regra da casa: HUD em DOM, nunca dentro do canvas.

## Paleta (marca)

| token | cor | papel |
|---|---|---|
| `--tinta` | **#090B0F** | preto grafite: base visual e superfícies |
| `--tinta2` | **#171B22** | cinza carbono: painéis e interfaces |
| `--vermelho` | **#C91F2C** | vermelho racing: ação, seleção, estado importante |
| `--prata` | **#BFC4CB** | prata metálico: marca e acabamento |

► **Decisão do regente:** estas quatro viram a base do tema. Mantemos **off-white
`#E8E4DA` para texto corrido** (legibilidade medida ≥ 4,5:1) e **âmbar/verde/vermelho do semáforo
como cores funcionais** — são leitura de jogo, não estética. Vermelho de ação passa de `#C0392B`
para `#C91F2C`.

Tipografia: **condensada esportiva nos títulos**, **técnica/mono nos dados** (Barlow Condensed +
JetBrains Mono já são as do projeto).

Proibido: estética genérica de jogo mobile, excesso de neon, visual futurista exagerado.

## As 6 telas (especificação)

| # | tela | o que tem de ter |
|---|---|---|
| 01 | **Menu / garagem cinematográfica** | carro protagonista em cena, navegação principal, acesso à carreira |
| 02 | **Seleção de veículo** | lista, **visualização 360°**, ficha técnica, personalização |
| 03 | **Preparação (oficina)** | motor, turbo, injeção, transmissão, embreagem, suspensão, pneus — cada peça com efeito |
| 04 | **Preparação da corrida** | escolha de pista, condições ambientais, adversário, regulagens do carro |
| 05 | **Corrida** | câmera cinematográfica, pista detalhada, adversário, HUD técnico |
| 06 | **Resultado e telemetria** | tempo, velocidade final, reação, desempenho por trecho, histórico |

► Mapeamento com o hub já despachado: 01 = menu+garagem, 02 = garagem/seleção, 03 = loja/preparação,
04 = nova (pré-corrida: pista + condição + adversário), 05 = pista/HUD, 06 = resultado+ranking.
**Falta a 04** — entra na fila.

## Pipeline de geração local (RunPod)

1. **Inspecionar** projeto, engine gráfica, resolução de referência e proporção das telas.
2. **Mapear** telas e componentes existentes; **inventariar** assets necessários.
3. Classificar cada asset: **3D · imagem 2D · textura · elemento de interface**.
4. Escolher modelo de geração por: **licença comercial**, integração com script, e adequação ao tipo
   (fotografia/produto, textura, edição e consistência). **Não assumir que o mais popular é o melhor.**
5. **Uma imagem de referência por categoria** antes de escalar — é o que evita "coleção de imagens de
   modelos diferentes".
6. **Presets documentados e reutilizáveis** (com seed quando houver).
7. Estrutura de arquivos separando **referências · gerados · aprovados**.
8. **Não gerar centenas de uma vez**: identidade → assets mestres → validar consistência → escalar.

### Checklist de rejeição de asset (vira portão do QA)
- geometria automotiva deformada
- componentes mecânicos impossíveis
- marcas/logotipos inventados dentro da imagem
- texto gerado artificialmente dentro da imagem
- diferença de estilo entre imagens da mesma categoria
- carro com proporção irreal / roda desproporcional

### Entregáveis do pipeline
manual de identidade · logo (horizontal, compacta, monocromática, favicon) · superfícies e texturas ·
fundos cinematográficos · biblioteca de veículos com padrão · UI kit · pipeline local documentado ·
primeira coleção aprovada · **relatório de compatibilidade e desempenho no RunPod**.

**Antes de gastar GPU com centenas de imagens, três entregáveis:** **brand book · UI kit · asset bible.**

## Estado real (medido 16/11)
- **GPU bloqueada:** Runpod responde `INSUFFICIENT_BALANCE`; o pod `arte-arrancada` (A40, US$ 0,59/h)
  foi encerrado às 01:48 (Brasília). Nada de geração nova até recarga.
- O lote de arte que existe (26 PNGs 1280×720 em `arte/lote/`) foi gerado antes disso e agora está
  **publicado e servindo 200** em `/_arrancada/arte/lote/`.
- Marca: o jogo no ar se chama **ARRANCADA — The Master Shifter**; "DRAG RACER V4" é o nome de
  trabalho do briefing. ► Mantemos ARRANCADA no produto; V4 fica como codinome interno.
