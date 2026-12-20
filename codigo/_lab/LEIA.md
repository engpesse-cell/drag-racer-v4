# _lab — os laboratórios (o ajuste fino de física e som)

Aqui está a **bancada**: as páginas cruas onde cada ajuste de física, motor, câmbio, áudio e
HUD foi medido antes de entrar no jogo. É onde estão os números que provam por que o carro
anda assim.

Origem no servidor: `/var/www/bancada/_lab/`.

## O que está aqui

- **43** arquivos de código e dado (`*.html`, `*.js`, `*.json`, `*.md`), 1,4 MB.
- Entradas principais: `index.html` (o menu dos labs), `piloto/lab.html` (laboratório do piloto),
  `completo.html`, `cru.html`, `internos-lab.html`, `custo-freq.html`, `custo-vazao.html`,
  `hud-qa.html`, `diag_motor.html`, `pose.html`, `piloto-glb.html`.
- Núcleo de física de bancada: `fisica.js` (md5 igual ao do jogo), `motor_main.js`,
  `motor_vivo_lab.js`, `adaptador.js`, `trem.js`, `dem_base.json`.
- Achados registrados: `piloto/ACHADOS.md`.
- Dados de rota: `rota_osm.json` (716 KB), `rota66_real.json`, `piloto.json`.
- Subpastas com o material de cada experimento: `piloto/`, `pecas/`, `carros/`, `mini/`, `som/`,
  `loja/`, `t/`, `int/`, `arte/`, `logs/`, `hud-prints/`, `som_orig/`.

## O que NÃO está aqui

O diretório original tem 745 arquivos / 45 MB. Ficaram fora, por tamanho e por não serem código:
imagens e prints (`hud-prints/`, `arte/`), áudio bruto (`som/`, `som_orig/`), logs e binários.
Esses continuam no servidor em `/var/www/bancada/_lab/`.

`_labtest/` também ficou fora: os dois arquivos que existem lá são `*.bak-1718` (cópia antiga de
carro), mesmo critério de `*.bak-*` do `IDEIA-DO-JOGO.md`.

Não existe `mede.js` em nenhum lugar do servidor — o nome apareceu numa lista antiga, mas o
arquivo nunca existiu com esse nome (a medição de bancada está em `motor_main.js`,
`motor_vivo_lab.js` e nos html de custo).
