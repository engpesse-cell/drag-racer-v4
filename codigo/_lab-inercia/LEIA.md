# _lab-inercia — laboratório de inércia (motor, trem de força e som em Worker)

Bancada separada para medir inércia: motor girando com massa de volante, embreagem e
caixa, com o som vindo de um worklet de áudio e o bake rodando fora da linha principal.

Origem no servidor: `/var/www/bancada/_lab-inercia/`.

## O que está aqui

- **11** arquivos de código e dado: `index.html`, `bake.html`, `lab-inercia.js`, `hud-lab.js`,
  `som-lab.js`, `som-banco.js`, `worklet-lab.js`, `motor_main2.js`, `motor_worker2.js`,
  `bake-worker.js` e `banco/banco.json` (o banco de curvas medido pelo bake).
- 276 KB no total.

## O que NÃO está aqui

O diretório original tem 6,8 MB; o restante é saída de bake e mídia, que vive no servidor.
