# 23 — VERIFICADOR FOTO REAL x MALHA 3D (feito e medido)

Data: 21/11/2026 · bancada local (`/root/verifica3d/`)
Pergunta do dono: *"vai colocar um verificador de compatibilidade com a foto real pra verificar se está 100% de acordo com a foto?"*

## 1. Regra que sustenta o verificador

**Dado manda, malha obedece.** A malha gerada pela placa é visual; quem tem número é a ficha.
Por isso o verificador mede em **três camadas**, e a mais dura não usa foto nenhuma:

| camada | o que mede | depende de foto? | confiança |
|---|---|---|---|
| L1 dimensões | bbox da malha x ficha oficial (comprimento, largura, altura) | não | alta — é aritmética |
| L2 silhueta | IoU + chamfer entre contorno da foto e contorno do render, com a câmera sendo **procurada** | sim | média — depende do recorte da foto |
| L3 regiões | desvio por terço (frente / meio / traseira) na sobreposição | sim | média |

Nota final = composição ponderada. A L1 puxa mais, porque é a única que não tem desculpa.

## 2. Pipeline implementado

`/root/verifica3d/verifica.py` (222 linhas) + `/root/glbshot/verifica.html` (viewer com modo máscara)

1. **Foto** → silhueta crua por cor (`--modo vermelho|claro|escuro`) + maior componente.
2. **Busca de pose** (estágio 1): varre yaw 0–360 (passo 15°), pitch {4,10,16,24}, fov 35; pontua por
   `IoU − 0,8 × chamfer` contra o contorno da foto. Refino fino ±12° / ±4 pitch.
3. **Limpeza da foto** (GrabCut semeado pela própria malha): dentro = objeto, anel de 60 px = fundo duro.
   2 rodadas, mantendo o blob que mais coincide com a malha.
4. **Tira sombra**: de baixo para cima, apaga pixel sem cor de objeto (sombras acham a base da silhueta
   e puxam a câmera para a vista lateral — medido: sem essa correção a pose ficava em yaw 70 em vez de 33).
5. **Busca de pose** (estágio 2): refaz contra a foto limpa.
6. **Mede**: IoU (normalização por letterbox, sem esticar), razão larg/alt, desvio por terço,
   dimensões x ficha, e escreve `relatorio.json` + `malha_render.png` + `foto_mascara.png` + `sobreposicao.png`.
7. **Laudo**: `laudo.py` monta o PNG com nota, veredito e tabela.

## 3. Provas rodadas (Corvette C5, foto real 1920x1032)

Foto: Wikimedia, Corvette C5 vermelho, frente-esquerda 3/4, fundo de estacionamento (sujo de propósito).

| medida | valor |
|---|---|
| pose achada | yaw 33° / pitch 2° / fov 35° |
| IoU silhueta | **0,597** |
| razão larg/alt | foto 1,991 x malha 1,617 (**−16,0%**) |
| comprimento | 4,552 x 4,565 m (**−0,28%**) |
| largura | 2,044 x 1,869 m (**+9,36%**) |
| altura | 1,113 x 1,212 m (**−8,17%**) |
| desvio por terço | frente +25% · meio +89% · traseira +20% |
| **nota** | **60,8 / REPROVADO** |

## 4. Teste de discriminação (o verificador ordena?)

Mesma foto, mesma ficha, malha trocada:

Mesmo recorte, mesma foto, mesma ficha, malha trocada:

| malha | pose achada | IoU | nota | veredito |
|---|---|---|---|---|
| Corvette C5 (carro certo) | 33° / 2° (bate com a foto) | 0,597 | **60,8** | REPROVADO |
| Ferrari 458 (carro errado) | 238° / 2° (lado errado) | 0,599 | **42,7** | REPROVADO |

Ordena corretamente — e note o detalhe que importa: **a IoU é igual (0,597 x 0,599)**. Silhueta não
distingue Ferrari de Corvette (carro é borrão). Quem separa é a L1 (largura +9,4% no Corvette x
+20,8% na Ferrari) e o desvio por região. Corrobora a regra: **ficha é o portão, silhueta é conferência.**
**Conclusão medida: silhueta não basta. A ficha é o portão.**

## 5. Erros que a construção revelou

- **Máscara 0/1 contra 0/255**: `cv2.resize` de máscara binária 0/1 e corte em `>127` zerava tudo → IoU 0
  em todas as poses. Normalizar para 0/255 antes de redimensionar.
- **IoU com bbox esticada** premiava carro de frente contra foto de lado (aspecto virava 1,0 por construção).
  Correção: letterbox (preserva proporção) — a proporção passa a ser medida, não disfarçada.
- **Preenchimento de buraco com floodFill do canto** comia o fundo inteiro quando o objeto tocava a borda
  (máscara saltou de 32% para 84% do quadro). Correção: só fecha região de 0 sem contato com a borda.
- **Sombra no chão** achatava a base e puxava a pose para yaw 70. Correção: `tira_sombra()`.
- **Foto de fundo sujo** (asfalto e tijolo são vermelho-saturados): a regra de cor pegava 32% do quadro.
  Correção: `--recorte x0,y0,x1,y1` (aceita fração 0–1) delimita a caixa do carro.

## 6. Custo

Verificador roda **local, custo zero**: Playwright + Chromium com swiftshader (sem GPU), OpenCV,
512x512 por render, ~90 screenshots por laudo, ~2 min de CPU por peça.

## 7. O que falta

- Veredito automático **por peça** no catálogo (`pecas/rodas-catalogo.js`): cada SKU com `laudo` anexado.
- Rodar a placa de imagem→3D (os 4 pods estão **EXITED**; saldo Runpod **US$ 1,957**).
- Comparar também **vista lateral pura** (ortho) — hoje a pose é única e 3/4; lateral pega erro de entre-eixos.
