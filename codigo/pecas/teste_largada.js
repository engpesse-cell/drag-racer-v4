
// Traco da largada (embreagem automatica): onde a moto trava.
const MF = require('/var/www/bancada/moto-fisica.js');
const st = MF.cria(1);
const linhas = [];
for (let i = 1; i <= 1200; i++) {
  MF.passo(st, 0.005, { gas: 1, freio: 0, meiaPista: 99 });
  if (i % 100 === 0) linhas.push([+(i*0.005).toFixed(1)+'s', MF.kmh(st).toFixed(1)+'kmh',
    'rpm='+Math.round(MF.rpm(st)), 'm'+(st.marcha), 'fx='+st.fx.toFixed(0),
    'cap='+st.gripLon.toFixed(0), 'patina='+(st.slipClutch||0).toFixed(1), st.aviso||''].join(' '));
}
console.log(linhas.join('\n'));
