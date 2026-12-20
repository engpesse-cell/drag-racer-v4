const fs=require('fs');
const W='/var/www/bancada/_lab-inercia/motor_worker2.js';
const F='/var/www/bancada/_lab-inercia/motor_main2.js';
const L='/var/www/bancada/_lab-inercia/lab-inercia.js';
const src={worker:fs.readFileSync(W,'utf8'), facade:fs.readFileSync(F,'utf8'), fisica:fs.readFileSync(L,'utf8')};
const out={};
// 1) o caminho quente pode matar o motor do WASM?
out.caminhoQuente={
  set_dyno_0: (src.worker.match(/es_set_dyno', \[0/g)||[]).length,
  dyno_soft: (src.worker.match(/es_dyno_soft/g)||[]).length,
  set_brake: (src.worker.match(/es_set_brake/g)||[]).length,
  soltaDyno_chamadas: (src.worker.match(/soltaDyno\(\)/g)||[]).length,
};
// 2) pontos de silencio possiveis na cadeia de audio (ganho zero, filtro invalido, desconexao)
out.silencio={
  gain_zero: (src.facade.match(/gain\.value = 0\b/g)||[]).length,
  ganhoMestre_zero: /ganhoMestre\(0\)/.test(src.facade),
  trim: (src.facade.match(/trim\.gain\.value = ([0-9.]+)/)||[])[1],
  filtros: (src.facade.match(/createBiquadFilter/g)||[]).length,
  waveshaper: (src.facade.match(/createWaveShaper/g)||[]).length,
  compressor: (src.facade.match(/createDynamicsCompressor/g)||[]).length,
};
// 3) a fisica: governador e variacao
const m = src.fisica.match(/S\.govInteg = Math\.max\([^;]+;/);
out.fisica={ govInteg: m?m[0]:'?',
  combVar: (src.fisica.match(/S\.combVar = [^;]+;/)||['?'])[0],
  I_MOT: (src.fisica.match(/var I_MOT = ([0-9.]+)/)||[])[1] };
// 4) ordem da cadeia declarada
const cadeia = src.facade.match(/mestra\.connect\(comp\); comp\.connect\(lim\); lim\.connect\(teto\);/);
out.cadeia={ ordem: cadeia?cadeia[0]:'?', fonte_gravacao: (src.facade.match(/var fonte = [^;]+;/)||['?'])[0] };
console.log(JSON.stringify(out,null,1));
