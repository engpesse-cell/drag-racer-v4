// s28b.js — frente 28, alternativa BARATA: esticar a janela do limitador de torque que já
// existe na física (Ttir, 0,97 do que o pneu aceita) em vez de escrever controlador PID.
var B = require('./lib-fis.js');
var janelas = {
  'atual (1a, v<12)': null,
  '1a toda':      'var lar = rel > 0 && s.marcha === 1;',
  'marchas 1-2':  'var lar = rel > 0 && s.marcha <= 2;',
  'todas':        'var lar = rel > 0;'
};
var ANTIGA = 'var lar = rel > 0 && s.marcha === 1 && s.v < 12;';
console.log('frente 28b — limitador Ttir com janela esticada (2 linhas de código, sem PID)\n');
console.log('carro      janela            ET(s)    dET     60ft(s)  d60    slipMax(g)  slip por marcha');
['corvette', 'ferrari', 'ej25'].forEach(function (id) {
  var base = B.roda(id, {});
  Object.keys(janelas).forEach(function (nome) {
    var pre = janelas[nome] ? function (t) { return t.replace(ANTIGA, janelas[nome]); } : null;
    var r = pre ? B.roda(id, { pre: pre }) : base;
    var porM = Object.keys(r.slipPorMarcha).sort().map(function (g) { return g + ':' + r.slipPorMarcha[g].toFixed(2); }).join(' ');
    console.log((id + '        ').slice(0, 11) + nome.padEnd(18) + r.et.toFixed(3).padStart(7) + '  ' +
      ((r.et - base.et >= 0 ? '+' : '') + (r.et - base.et).toFixed(3)).padStart(7) + '  ' +
      r.t60.toFixed(3).padStart(7) + '  ' +
      ((r.t60 - base.t60 >= 0 ? '+' : '') + (r.t60 - base.t60).toFixed(3)).padStart(6) + '  ' +
      r.slipMax.toFixed(2) + '(g' + r.marchaPico + ')  ' + porM);
  });
  console.log('');
});
