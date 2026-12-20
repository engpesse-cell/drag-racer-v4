// sweep18.js — frente 18: diferencial. Aberto x TBR x spool, com e sem reação de torque na bitola.
var exp = require('./exp.js');
var carros = [
  { id: 'corvette', bitola: 1.578, roda: 0.34 },
  { id: 'ej25', bitola: 1.52, roda: 0.33 },
  { id: 'corsa16', bitola: 1.38, roda: 0.29 }
];

console.log('carro      modelo                         share  ET(s)   60ft(s)  trap   patin%  maxSlip');
carros.forEach(function (c) {
  [{ nome: 'atual (=spool, 1 pneu com Fz do eixo)', diff: null }].concat(
    [1, 2.5, 4.0, 1e9].map(function (tbr) {
      return { nome: 'TBR ' + tbr, tbr: tbr };
    })
  ).forEach(function (cfg) {
    var shares = cfg.diff === null ? [null] : [1.0, 0.5, 0.0];
    shares.forEach(function (sh) {
      var o = cfg.diff === null ? {} : { diff: { tbr: cfg.tbr, bitola: c.bitola, roda: c.roda, share: sh } };
      var r = exp.roda(c.id, o);
      console.log(
        (c.id + '          ').slice(0, 10) +
        (cfg.nome + '                                  ').slice(0, 33) +
        (sh === null ? '  -  ' : String(sh).padStart(5)) + '  ' +
        (r.et ? r.et.toFixed(3) : '  --  ').padStart(6) + '  ' +
        (r.t60 ? r.t60.toFixed(3) : '  --  ').padStart(7) + '  ' +
        (r.trap ? r.trap.toFixed(0) : '0').padStart(5) + '  ' +
        String(r.patinandoPct).padStart(6) + '  ' +
        String(r.maxSlip).padStart(6) + '  ' + r.marchas
      );
    });
  });
  console.log('');
});
