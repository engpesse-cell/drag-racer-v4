# esim — o motor de simulação (fonte) e o que é nosso nele

## De onde vem

O simulador de motor é o **engine-sim** de Ange Yaghi, aberto, licença **MIT**
(cópia em `LICENSE`, Copyright 2022 Ange Yaghi) — https://github.com/ange-yaghi/engine-sim.
Não é código nosso: é a base sobre a qual o jogo roda por WASM.

## O que é nosso

Sobre o código original, a nossa parte do motor de arrancada está em `mudancas-nossas.patch`:

- **35 arquivos, +3554 / -151 linhas** contra o commit da base (`85f7c3b`).
- Os arquivos tocados estão aqui completos, em `include/`, `src/` e `assets/` —
  `intake.h`, `gas_system.h`, `combustion_chamber.cpp`, `gas_system.cpp`, `intake.cpp`,
  `headless_main.mr` e os demais listados no patch.
- O patch é contra a base `85f7c3b`; aplica-se com
  `git apply mudancas-nossas.patch` dentro de um clone do engine-sim nesse commit.

## O que não está aqui

- **O build**: `dependencies/`, `m` (submódulos), binários e `engine_sim.wasm` não entram
  por tamanho. O build vive na VPS em `/root/esim-os` (compila com CMake; ver `CMakeLists.txt`
  e `README.md` originais).
- O `.wasm` já compilado que o jogo carrega é `codigo/engine_sim.js` + o wasm servido no site.
- A calibração (curvas, números de motor, carros) está em `codigo/carros.json`,
  `codigo/motores.json`, `codigo/engines.json`, `codigo/curvas.json` e
  `codigo/engines/*.mr` — esses estão no repositório.

## Como ler para revisar física

1. O corte, o giro e a admissão: `include/intake.h`, `src/intake.cpp`, `src/gas_system.cpp`.
2. A queima e a pressão: `src/combustion_chamber.cpp`.
3. A bancada que mede isso fora do jogo: `../_lab/` (ver `../_lab/LEIA.md`).
4. A física do carro no jogo (fora do wasm): `../fisica.js`, `../moto-fisica.js`,
   `../teste_fisica.js`, `../contrato.js`.
