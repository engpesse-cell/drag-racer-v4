# 09 — ASSET BIBLE, BRAND BOOK E PIPELINE DE ARTE (ARRANCADA)

Entregáveis do briefing `08-DIRECAO-DE-ARTE-E-PIPELINE.md`, escritos em 16/11.
**Estado da GPU (medido):** Runpod responde `INSUFFICIENT_BALANCE`; o pod `arte-arrancada`
(A40, US$ 0,59/h) foi encerrado às 01:48. **Nada de geração nova até haver saldo** — o que
existe abaixo é pipeline + presets prontos para rodar, e a coleção já aprovada como primeira
base (26 PNGs servindo 200 em `/_arrancada/arte/lote/`).

---

## 1. Brand book (arte, não painel)

Arquivos: `arte/brand/marca.svg` (marca) · `arte/brand/BRAND-BOOK.html` (documento).
Publicado em `/_arrancada/arte/brand/BRAND-BOOK.html`.

- **Marca própria, geométrica**: duas faixas (as duas pistas empilhadas, como no jogo) saindo
  de uma linha de largada vermelha, com duas pontas (chevron) à direita. Sem texto dentro da
  imagem, sem gradiente, sem glow — pelo próprio despacho ("tinta e off-white, nada de glow").
- **Lockups**: horizontal (marca + nome), compacta (só marca), monocromática (1 cor),
  favicon 16 px. Todos provados em **fundo escuro `#090B0F` E claro `#F5F3EF`**, de **16 px a
  320 px** na mesma página — é a prova exigida de "funciona pequeno e grande, claro e escuro".
- **Paleta**: `#090B0F` tinta · `#171B22` grafite · `#C91F2C` vermelho · `#BFC4CB` cinza,
  mais `#F5F3EF` papel e `#0E1116` tinta pura para logo sobre papel. Proporção 80/14/6.
- **Tipografia**: Barlow Condensed (display caixa alta, texto caixa mista), números tabulares
  em tudo que corre. Escala 84/56/34/26/18/15/12 px.
- **Regra de terceiro**: nenhuma marca de banco de imagens, nenhuma "inspirada" em marca real.

## 2. Asset bible — inventário por categoria (com 1 referência aprovada por categoria)

Regra do briefing: **nenhuma categoria escala antes de ter uma imagem de referência aprovada.**
Se a referência não existe ainda, a categoria está `SEM REFERÊNCIA` e não gera.

| # | categoria | referência aprovada (arquivo) | px | estado |
|---|---|---|---|---|
| 1 | Cenário de pista (dia/noite/entardecer) | `arte/lote/cenario-noite.png` | 1280×640 | **aprovado** (em uso 3D) |
| 2 | Pista / asfalto (material tileável) | `arte/lote/asfalto-tile-2x2.png` | 1024×1024 | **aprovado** (em uso 3D) |
| 3 | Arquibancada / plateia | `arte/lote/arquibancada-publico.png` | 1536×512 | **aprovado** (em uso 3D) |
| 4 | Skyline / horizonte urbano | `arte/lote/skyline-cidade.png` | 1536×512 | **aprovado** (em uso 3D) |
| 5 | Muro / cerca perimetral | `arte/lote/muro-cerca.png` | 1536×384 | **aprovado** |
| 6 | Pista molhada / chuva | `arte/lote/pista-chuva.png` | 1536×640 | **aprovado** |
| 7 | Emblema / selo da marca | `arte/lote/emblema-arrancada.png` | 768×768 | **aprovado** (uso no menu) |
| 8 | Telas de interface (fundo de menu) | `arte/lote/tela-login.png` | 1280×720 | **aprovado** — UI kit é do painel, não do Diretor de Arte |
| 9 | Badges / ranking | `arte/lote/badge-ranking.png` | 768×768 | **aprovado** |
| 10 | Capa de divulgação | `arte/lote/capa-divulgacao.png` | 1536×864 | **aprovado** |
| 11 | **Carro (geometria automotiva)** | — | — | `SEM REFERÊNCIA` → **não gera.** Carro do jogo é malha (GLB/gltf), não imagem. |
| 12 | **Oficina / garagem (interior)** | — | — | `SEM REFERÊNCIA` → não gera até referência aprovada |

Coleção existente = 26 PNGs em `arte/lote/` (categorias 1–10). É a primeira base da bible.
**O que falta** (11 e 12) está marcado — não se inventa referência "no meio da escala".

## 3. Presets de geração (para rodar quando houver saldo)

Presets por categoria, com **seed fixa** para reprodutibilidade. Base: SDXL/Qwen-Image em
placa alugada; nada de chamar API paga sem autorização do dono.

```yaml
comum:
  seed: 20261116            # mesma seed = mesma imagem; muda 1 coisa por vez
  steps: 32
  cfg: 5.0
  sampler: dpmpp_2m
  negativo: >
    texto, letras, watermark, assinatura, logo inventado, marca d'água, moldura,
    colagem, múltiplas imagens, pessoa deformada, roda oval, carro derretido,
    perspectiva impossível, HDR estourado, glow roxo, lente olho de peixe
cenario:            # categorias 1 e 6
  ratio: "1280x640" # 2,000 — é a razão da coleção aprovada
  prompt: >
    pista de arrancada noturna vista de fora, asfalto com emenda e borracha acumulada,
    luz de sódio âmbar contida, arquibancada em silhueta, sem glow, sem roxo,
    alto contraste, tinta e off-white, cinema 35mm, grão fino
material:           # categorias 2, 5
  ratio: "1024x1024" # tileável: emenda tem de casar borda com borda
  prompt: >
    textura de asfalto preto com grão fino e remendo, sem perspectiva, ortogonal,
    iluminação plana e uniforme, tileável, sem sombra direcional
plateia:            # categoria 3
  ratio: "1536x512"  # 3,000
  prompt: >
    arquibancada lotada vista de frente, público variado em silhueta colorida,
    profundidade por fileira, sem rosto em detalhe, luz lateral de refletor
skyline:            # categoria 4
  ratio: "1536x512"
  prompt: >
    horizonte urbano baixo à noite, galpões e torres de luz, janelas âmbar esparsas,
    névoa baixa, sem glow, silhueta limpa
emblema:            # categoria 7
  ratio: "768x768"
  prompt: >
    emblema circular chapado, duas faixas saindo de uma linha de largada,
    duas cores (tinta e vermelho #C91F2C), sem texto, bordas limpas, vetorizável
```

**Regra de ouro do preset**: `seed` + 1 variável por vez. Mudou prompt e seed juntos? Você não
sabe o que melhorou (mesma regra do projeto, `00-REGRAS-DO-PROJETO.md`).

## 4. Pipeline e pastas

```
arte/asset-bible/
  referencias/   1 imagem por categoria, aprovada — fonte da verdade visual
  gerados/       tudo que saiu da placa, cru, com nome que carrega preset+seed
  aprovados/     só o que passou no checklist desta página
  rejeitados/    com o motivo no nome (ex: __rej-roda-oval)
```
**Nome do arquivo**: `<categoria>-<preset>-s<seed>-v<n>.png` — ex.:
`cenario-noite-s20261116-v03.png`. Sem nome, não entra em pasta nenhuma.

Fluxo: `referencias/` define o alvo → gera em `gerados/` → checklist → `aprovados/` ou
`rejeitados/`. Só o que está em `aprovados/` pode ser publicado em `/_arrancada/arte/lote/`.

## 5. Checklist de rejeição (vira portão do QA)

Rejeita a imagem se **qualquer** item abaixo for verdadeiro:

1. **Geometria automotiva deformada** — carro com roda oval, caimento impossível, capô
   assimétrico, carroceria "derretida".
2. **Componente mecânico impossível** — peça que não existe (escapamento saindo do teto,
   turbo com 2 entradas sem saída, eixo flutuando).
3. **Logo inventado** — qualquer marca/letra/emblema que não seja a marca própria do
   brand book (mesmo que "pareça" com uma real).
4. **Texto gerado dentro da imagem** — qualquer letra, número ou placa escrita por IA.
   Texto é sempre HTML/SVG.
5. **Estilo inconsistente dentro da categoria** — a imagem não parece da mesma coleção da
   referência aprovada (paleta, grão, contraste, direção de luz).
6. **Roda desproporcional** — Ø da roda fora de 60–66% do Ø do pneu; aro com banda < 6%.
7. **Perspectiva errada** — horizonte duplo, ponto de fuga trocado, sombra em duas direções.
8. **Arte esticada** — razão do plano ≠ razão de pixels do arquivo (medido no 3D:
   `Pista.arte.planos[].esticado` deve ser `false`).

## 6. O que já está no ar (prova)

- `/_arrancada/arte/lote/` — 26 PNGs, HTTP 200.
- `/_arrancada/arte/brand/BRAND-BOOK.html` + `marca.svg` — HTTP 200.
- Shader da plateia: **corrigido** (17 → 8 slots de atributo, `Too many attributes (iLod)`
  resolvido; console limpo na raiz). Ver `pista.js`, bloco "PLATEIA INSTANCIADA".
