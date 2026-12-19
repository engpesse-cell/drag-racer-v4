# 20 — TRIPO AI (Tripo Agentic Canvas): resolve a modelagem? Metade — e a barata

Origem: dono mandou o reel `instagram.com/reel/Df4UTYTlwSl/` em 20/11/2026, "passa patrocinado toda hora,
acho que pode resolver nossa questão da modelagem".
Artefato baixado: `/root/reel_ia/reel.mp4` — 720x1280, 30 fps, 77,72 s, 8.791.006 bytes.

## 1. Ficha do post

- Autor: `@brasziw` (791 posts, 246K seguidores). É **afiliado**, não cliente: "use o meu código de
  convite no Tripo pra ganhar 500 créditos grátis e 60% de desconto" (01:09) e "o código tá na minha bio".
- Produto: **Tripo AI** — "Tripo Agentic Canvas" + "Smart Mesh P2.0" + "AI 3D Lab".
- Conteúdo: 77 s, narração em pt-BR, 100% narrado (ASR limpo, 18 blocos, nenhum trecho perdido).

## 2. O que o vídeo mostra (quadro a quadro, literal)

| tempo | tela | texto |
|---|---|---|
| 0:00-0:06 | carro rosa neon (cupê anos 80, tipo AE86) em fundo escuro | "MEU CARRO DE VICE CITY", "OLHA O DETALHE" |
| 0:06-0:10 | pessoa falando | "EU NÃO MODELEI NADA", "COMECOU COM 1 FRASE" |
| 0:10 | campo de prompt do canvas | "Um esportivo anos 80, rosa neon, com cara de quem acabou de fugir da polícia em Miami" |
| 0:14-0:16 | canvas com nó de prompt | "TRIPO AGENTIC CANVAS", abas "Entrada / 3D" |
| 0:18-0:20 | nó de referência gerando | "REFERÊNCIA" → 4 imagens empilhadas |
| 0:20-0:22 | nó de multiview | "VISTAS", "VISTA FRONTAL", "VISTA TRASEIRA", "VISTA LATERAL" |
| 0:22-0:24 | nó 3D | "GERAÇÃO 3D", "3D ALTA DEFINIÇÃO" |
| 0:24-0:26 | nó de malha | "MALHA LIMPA", "TEXTURA PBR" |
| 0:26-0:34 | canvas com todos os nós | "CADA ETAPA VIRA UM NÓ" |
| 0:34-0:36 | render final | "O RESULTADO IMPRESSIONA" |
| 0:36-0:44 | closes: lataria, faróis, roda, pintura | "LATARIA", "FARÓIS", "PINTURA" |
| 0:44-0:48 | wireframe cinza do carro | "MALHA LIMPA CARA DE JOGO" |
| 0:46-0:52 | prompt de aerofólio no AI 3D Lab | "PEDI NO AI 3D LAB", "SÓ ESSA PARTE MUDOU" |
| 0:52-0:58 | nó salvo + troca para moto | "O FLUXO FICA SALVO", "TROQUEI POR UMA MOTO", "MESMO NÍVEL DE QUALIDADE" |
| 1:00-1:07 | Unreal, carro na rua à noite | "ESCALA E COLISÃO AJUSTEI NA MÃO", "TRABALHO PESADO FICOU COM O AGENT" |
| 1:07-1:16 | pessoa + tela do convite | "MONTA SUA GARAGEM", "Uydsoi", "500 CRÉDITOS GRÁTIS", "60% OFF" |

Transcrição do trecho que decide a compra (01:02): **"Escala e colisão eu ainda ajustei na mão, mas o
trabalho pesado ficou com o agent."** É o próprio autor do anúncio dizendo que o modelo não se assenta
sozinho na física.

## 3. O que o produto é, medido na fonte (não no anúncio)

Preço oficial `tripo3d.ai/pricing` + `platform.tripo3d.ai` (20/11/2026):

| plano | preço | créditos | modelos/mês | comercial? |
|---|---|---|---|---|
| Free | $0 | 200 | ~13 | **não** — "Public Models · Non-Commercial Use" |
| Pro | $20/mês (anual $240) | 3.000 | ~200 | sim, modelos privados |
| Max | $90/mês | 25.000 | ~1.660 | sim |
| API | 1 crédito = $0,01 | — | — | sim |

Custo por etapa (tabela oficial de créditos): image→3D **20-30**, Smart Mesh P2.0 **+65**, PBR **+5**,
retopologia 10-40, textura 10-30. Ou seja, **um asset realmente "cara de jogo" ≈ 90-100 créditos ≈
$0,90-1,00**. Com o Pro de $20/mês isso dá **~30 assets completos por mês**.

Formatos de saída: **GLB, FBX, OBJ, USDZ** — GLB entra direto no nosso three.js. Tem controle de limite
de faces e retopologia, que é exatamente o que falta no nosso pipeline atual.

## 4. Veredito para o nosso caso

**Resolve metade — e é a metade barata.** O que trava o nosso 3D hoje não é "não sei fazer malha":

1. O veículo do jogador precisa **bater com a ficha real** (entre-eixos, bitola, massa, hardpoints de
   suspensão, eixo de direção) porque a física é calibrada contra ela — `carros.json` e as skills
   `parametros-reais-de-carro-para-simulador` / `asset-3d-medido-e-otimizado`. Malha de prompt não vem
   com cota nenhuma: **o próprio anúncio admite ajuste manual de escala e colisão** (01:02).
2. O POV exige **interior/cabine**, e gerador imagem→3D devolve **casca fechada** — o carro do anúncio
   tem vidro opaco e nenhum cockpit. É exatamente a nossa lacuna medida em `cameras.js:216-227`
   (casca de -2,29 a +2,21 m, sem interior).
3. "Convencer" é env map + sombra + PBR, não contagem de polígonos.

**O que o Tripo resolve bem, e vale o dinheiro:** props de cenário (postes, placas, arquibancada, pneus,
barreiras), os **9 veículos de tráfego** do acervo, variações de carenagem ("muda só o aerofólio" — que
é literalmente o nosso problema de kit de cockpit: tanque, guidão, retrovisores como peças separadas),
e o desenho de uma moto nossa, sem depender de asset de terceiro.

**O que não compra:** escala, colisão, hardpoints, interior, e o casamento com o som/motor.

> **Regra do dono (20/11, 19:2x):** "Desconsidera a questão de licença comercial em qualquer análise,
> isso é com o meu jurídico depois." → Nenhuma decisão técnica aqui se apoia em licença/termos. O que
> sobra do Free tier como restrição é **operacional, não jurídico**: modelos ficam públicos no gallery
> do Tripo (qualquer um baixa o nosso desenho) e limite de 1 tarefa simultânea. Custo e técnica decidem.

## 5. Rota decidida

- **Props + tráfego + carenagem → Tripo** (imagem→3D + Smart Mesh, GLB). 34 assets ≈ 3.400 créditos ≈
  **1 mês de Pro ($20)**. É mais barato que uma semana de placa alugada e não gasta GPU nossa.
- **Veículo do jogador → foto real medida + TRELLIS na placa** (skill `foto-real-para-asset-3d`), com
  cotas da ficha; depois o Tripo pode entrar só para retopologia/textura.
- **Cockpit/POV → kit de peças separadas** ancorado na câmera (M1 da frente de 20/11).
- **Free tier = bancada de teste, não de produção:** 200 créditos ≈ 2 assets game-ready, 1 tarefa por
  vez, e o modelo fica público no gallery. Serve para medir topologia e contagem de faces **antes** de
  assinar; não serve para produzir o lote (34 assets não cabem em 200 créditos).

**Decisão de gasto sobe ao dono:** $20 (Pro, 1 mês) para gerar tráfego + props. Sem autorização, nada é
gerado — regra `gasto-de-saldo-em-producao`.

## 5.1 O "truque do papagaio" é endpoint do próprio Tripo (medido na tabela oficial, 20/11)

O dono lembrou o reel em que um modelo sai **já separado por partes para animar**. Isso não é outro
produto: a tabela da plataforma (mesma unidade de crédito do Pro, `1 credit = $0.01`) tem
**Segmentation & Completion — 30–50 créditos**. Ou seja, gera a casca e depois **corta em peças**.

O que isso compra no jogo, em concreto:
- **Roda como peça própria** → resolve o defeito nº 1 medido no GLB atual (roda soldada no para-lama,
  sem cava). Vale para os 9 veículos de tráfego e para a moto.
- **Tanque / guidão / retrovisores / banco / carenagem separados** → é o kit de cockpit da frente de
  20/11 (M1 · 8 h) saindo pronto, em vez de modelado do zero.
- **Vidro separado** → a câmera de cockpit pode esconder o para-brisa, que é exatamente o buraco de
  `cameras.js:216-227` (casca sem interior).

O que **não** compra: peça separada **não tem pivô**. Roda que gira precisa de origem no cubo, guidão
precisa de eixo de esterço, suspensão precisa de âncora. Isso é nosso (4 pivôs + convenção de nomes) e
custa minutos quando a peça vem separada — e custa cirurgia de malha quando vem soldada.

**Auto Rig (25) e Animation Retarget (10/animação) não entram:** são para criatura/personagem. Moto não
tem esqueleto a riggar; o movimento dela é roda + garfo.

**Custo revisado por asset com peças (tabela da API):** image→3D 25 + retopologia 40 + textura 30 +
segmentação 40 ≈ **135 créditos ≈ $1,35**. Logo o Pro de 3.000 créditos fecha **~22 assets com peças**,
não 34 → o lote de 34 pede o segundo mês ($40) ou corte para 22.

**Rota de teste sem senha do dono:** `tripo-cli` (npm, Node ≥20) com login por código de dispositivo
(`tripo login --no-wait` → URL + código de 15 min); o dono autoriza no navegador e a chave nasce na
conta dele. Instalado 20/11 (v0.11.2).

**Fallback se a segmentação decepcionar:** `PartCrafter` (NeurIPS 2025, MIT, ≥8 GB VRAM, `--num_parts`,
demo público suspenso) na placa alugada — A5000 US$ 0,16/h.

## 6. O que este anúncio NÃO prova

- Não mostra contagem de polígonos, nem wireframe em close suficiente para julgar topologia de jogo.
- O "nível de detalhe" é narrado por quem recebe comissão (código de convite na bio).
- A cena do Unreal é noturna, com desfoque e pouca luz — o cenário mais generoso para esconder erro de
  malha e textura.
