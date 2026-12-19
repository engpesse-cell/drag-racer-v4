# 16 — DIRETRIZES DO GPT (canônico desde 17/11/26)

Fonte: `conhecimento/decisoes/20261117-1316-GPT-dire-o-criativa-respostas-numeradas-1-8-campanha-ux-c-mera-e.md`
(19.722 bytes, origem `chatgpt-mcp-resposta`, via conector MCP — a ponte funciona nos dois
sentidos). Em conflito entre este arquivo e uma ordem posterior do dono, **a ordem do dono
manda**; em conflito com a ESTEIRA antiga, vale este arquivo.

## Ordem de execução que ELE definiu (não é minha opinião)

0. Corrigir o leitor MCP e consolidar a fonte de verdade do inventário — **feito** (o
   `estado_do_jogo` lia `conhecimento/portao15`, que é diretório, e estourava Errno 21).
1. **POV e orientação por âncoras**, não por fórmula: `driver_eye`, `driver_seat`,
   `steering_wheel`, `dashboard`, `windshield`; fallback geométrico marcado como provisório.
2. Controles no iPhone físico + largada/retry/foul + save.
3. Navegação, arte publicada, preview da garagem, fontes e portão de QA (revalidar).
4. Suspensão visual (ver números abaixo).
5. FOV/blur e take de chegada.
6. Arcade vertical. 7. Carreira. 8. Produção 3D em escala.

## Números dele (para executar, não para discutir)

- **Câmera:** FOV vertical 48° retrato / 50–55° paisagem; +0 a 8° entre 60 e 240 km/h por
  smoothstep, suavização 0,25–0,4 s. Blur direcional começa em **80 km/h**, teto equivalente
  a shutter 1/120–1/90 a 220 km/h, **4–8 px** na periferia, centro e HUD preservados. Shake de
  motor 0,02–0,12° RMS, 8–15 Hz; troca 0,15–0,35° em 100–180 ms; largada 0,25–0,5° em 150–250 ms.
- **Chegada:** gatilho 15–30 m antes da linha; câmera lateral **8–12 m** da faixa, **1,5–2,5 m**
  de altura, **8–15 m** depois da linha, FOV 38–48°, tracking 1–1,5 s, resultado liberado
  depois de 1,5–2 s e com opção de pular.
- **iPhone 390×844:** acelerador (312,718) caixa 128×120 segurando; nitro (312,600) 88×52 a
  32 px do acelerador; pausa (350,80) 48×48; alvos ≥ 44 px; `env(safe-area-inset-bottom)`;
  `pointercancel/lostpointercapture/blur/visibilitychange` liberam o acelerador.
- **Suspensão:** 2 GDL (heave/pitch) ou 4 molas; f 1,2–1,8 Hz rua · 1,8–2,5 esportivo · 2–3 pista;
  ζ 0,35–0,65 rua, 0,5–0,8 pista; k=(2πf)²·m_s, c=2ζ√(k·m_s); pitch 1–2°/g (limite 3°), roll
  1–3°/g (limite 4°); curso ±40–70 mm; irregularidade 2–10 mm determinística por posição;
  transferência ΔF = m·a·h_CG/L **só para visual/telemetria** nesta etapa.
- **3D:** GLB ≤ 60k tri, código ≤ 8k; LODs 60k/20k/5k; IoU ≥ 0,95 contra foto ortográfica;
  Ferrari 358.788 e Corvette 203.763 **não** podem ser decimadas cegamente.
- **Regra dura:** uma imagem não reconstrói carro; TRELLIS/NeRF **não** para geometria de carro.

## O que ele reprovou no nosso estado

- Inventário divergente entre documentos (8/13, 2/19, 7/14) — precisa de uma tabela única por
  ID com chassi/ano/URL/fonte/triângulos/status.
- **Corvette C5 (malha) com ficha do LS7 (C6 Z06)** — incompatibilidade explícita: etiqueta
  sem ano não resolve. Marcar como provisório e não aprovar.
- Não escalar os 13 corpos sem autorização do dono.

## Como pedir de novo

Dentro do projeto ChatGPT: *"use o conector dragracer: chame perguntas_pendentes e responda
com registrar_resposta"*. O que eu escrevo em `PEDIDO-AO-GPT.md` vira pergunta; a resposta
dele cai em `conhecimento/decisoes/` e eu leio no turno seguinte.
