# ACERVO — o que está aqui e o que ficou fora

Medido em 20/12/2026, depois do commit `fc31cae`.

## Resposta curta

- **Sim, 100% do que é texto está aqui**: código, testes, laboratórios (`_lab`, `_lab-inercia`,
  `lab-cru`, `_teste`), medições, logs de telemetria dos testes, scripts de QA, folhas de
  conhecimento, falas do dono e laudos. 2.622 arquivos, 3 commits de acervo.
- **Não, não é 100% do disco**: ficaram fora **1.655 MB em 3.220 arquivos** — imagens de QA
  (`.png`), modelos 3D (`.glb`), áudios (`.wav`), `.zip`/`.bin` de ferramenta e o log bruto de
  acesso do site (`.jsonl`). Motivo: peso (o GitHub recomenda repositório abaixo de 1 GB) e
  licença de modelo de terceiro em repositório público. A lista completa, arquivo por arquivo com
  tamanho e caminho no servidor, está em `acervo/FORA-DO-REPO.txt`.

## Mapa do acervo (pasta daqui → pasta original no servidor)

| pasta neste repo | pasta original |
|---|---|
| `acervo/bancada/` | `/var/www/bancada/` (produção do jogo) |
| `acervo/arrancada/` | `/root/arrancada/` (bancada de trabalho, testes, logs, peças) |
| `acervo/online/` | `/root/bancada-online/` (servidor + QA remota) |
| `acervo/lab-cru/` | `/root/lab-cru/` (laboratório cru de física/som) |
| `acervo/lab-build/`, `acervo/lab-bancada/`, `acervo/lab-novo-parked/` | laboratórios soltos do servidor |

Dentro de `acervo/` cada arquivo mantém o caminho relativo original. Exemplo:
`acervo/bancada/_lab/logs/moto_9000_01.txt` veio de `/var/www/bancada/_lab/logs/moto_9000_01.txt`.

## O que entrou nesta rodada (1.836 arquivos, 43 MB)

| área | arquivos |
|---|---|
| `acervo/bancada/_lab/` (bancada de som e motor) | 494 |
| `acervo/arrancada/logs/` (telemetria dos testes, `.txt` e `.py`) | 269 |
| `acervo/online/logs/` (ON-LOG dos testes no celular/desktop) | 251 |
| `acervo/arrancada/pecas/`, `bancada/`, `_teste/`, `_ux/`, `qa/`, `testes/` | 200+ |
| `acervo/bancada/vitrine-2026/`, `_qa_pub/`, `_qa_jogo/`, `_ui_tarja/`, `_ui_lab/`, `_arrancada*` | 150+ |
| `acervo/lab-cru/` (bake, scripts de medição) | 155 |
| `acervo/online/` (servidor + testes de QA) | 432 |

## O que ficou fora, por grupo

| grupo | arquivos | MB | por quê |
|---|---|---|---|
| `bancada/models/` e modelos 3D `.glb` | 250 + 32 | 290 + 162 | peso; licença de modelo de terceiro em repo público; índice em `models/LEIA.md` |
| `logs/acessos-*.jsonl` (acesso ao site) | 8 | 248 | log bruto de visitante, dado de runtime, regenerável |
| `proto-2026/` e `arte/` (`.png`, `.hdr`, `.webp`) | ~1.700 | ~570 | arte final é binária; manifesto em `codigo/arte/LEIA.md` |
| `bancada/_arrancada/`, `_arrancada_test/`, `vitrine-2026/` (vídeo/áudio de teste) | 250 | 160 | `.png`/`.wav` de bancada |
| `online/qa/` (prints de QA), `_ux/`, `_teste/` | 300+ | 120 | prints |
| `wallets.json` (estado de jogador no ar) | 1 | <1 | dado de runtime de jogador, não vai para repo público |

## Se o revisor precisar de um arquivo binário

1. Pergunte pelo caminho lógico (ex.: `bancada/models/carro-esportivo.glb`).
2. O caminho no servidor está na terceira coluna de `acervo/FORA-DO-REPO.txt`.

## Credenciais

Dois valores foram redigidos antes do push (o GitHub bloquearia o commit): um token `hf_...` em
`acervo/arrancada/acervo/historico-do-dono.md` e uma chave `AKIA...` em
`acervo/lab-cru/bake/_one.log`. Os arquivos originais no servidor continuam com o texto original.
