# ACERVO COMPLETO — índice

O Engenheiro de Física recebe o acervo inteiro. Nada foi resumido; o que está aqui é a
fonte. Se ele decidir simplificar, é decisão dele e fica registrada.

## 1. Bancada crua validada (`lab-cru/`)
O modelo que o dono validou ao vivo. 2.462 linhas. Câmbio troca, roda escorrega, carro anda;
do motor vem só o giro.

- `lab-cru/index.html` — 99 KB
- `lab-cru/motor_main.js` — 6 KB
- `lab-cru/motor_view.js` — 9 KB
- `lab-cru/motor_vivo_lab.js` — 11 KB

## 2. Jogo em produção (`jogo-ao-vivo/`)
O `app.js` com 6.833 linhas é a integração engine_sim ↔ veículo que está no ar hoje:
embreagem por pé, âncora de 15 Nm, rolete vs tambor, troca de marcha, cidade/estrada.

- `jogo-ao-vivo/_t_worker.js` — 3 KB
- `jogo-ao-vivo/app.js` — 326 KB
- `jogo-ao-vivo/motor_worker.js` — 6 KB
- `jogo-ao-vivo/worker.js` — 6 KB
- `jogo-ao-vivo/worklet.js` — 7 KB

## 3. Motores (`motores/`)
29 arquivos `.mr` — o acervo real do engine_sim.

01_honda_trx520, 01_subaru_ej25_eh, 02_kohler_ch750, 02_subaru_ej25_uh, 03_2jz, 03_harley_davidson_shovelhead, 04_60_degree_v6, 04_hayabusa, 05_honda_vtec, 05_odd_fire_v6, 06_even_fire_v6, 06_subaru_ej25, 07_audi_i5, 07_gm_ls, 08_ferrari_f136_v8, 08_radial_5, 09_radial_9, 10_lfa_v10, 11_merlin_v12, 12_ferrari_412_t2, M52B28, chev_truck_454, engine_03_for_e1, f136_v8, ferrari_sweep, i5, kohler_ch750, radial, s

## 4. Histórico do dono (`historico-do-dono.md`)
196 falas literais dele sobre o motor: pedidos, correções, recusas. Sem resumo.

## 5. Laudos medidos (`laudos-medidos.md`)
309 conclusões técnicas com número, já medidas. Serve para não repetir medição.

## 6. Dossiê de engenharia (`../conhecimento/01-ENGENHARIA-MOTOR.md`)
Organiza o que importa do acervo acima: números medidos, hipóteses descartadas com o
motivo, armadilhas do engine_sim e o estado real do ET. É o mapa — as fontes são os itens 1-5.

## 7. Skills do domínio
25 a 35 skills já instaladas no perfil, herdadas do Oráculo. As principais:
`trem-de-forca-em-simulacao`, `embreagem-e-marcha-em-jogo`, `fisica-de-massa-em-simulacao`,
`engine-sim-angethegreat-headless`, `motor-wasm-no-navegador`, `motor-simulado-em-jogo-web`,
`lab-isolado-de-motor-e-trem-de-forca`, `bancada-crua-para-isolar-defeito`,
`realismo-de-lenta-e-tremor-de-motor`, `audio-de-motor-por-combustao`.